import { toast } from '@renderer-shared/components/haru-hints/toast'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import {
  type WechatArticle,
  type WechatTierGroup,
  findWechatUrl,
  wechatArticleKey,
  wechatTierGroups
} from '@shared/haru/wechat'
import {
  type WechatAlbum,
  type WechatAlbumRef,
  albumKey,
  albumPageUrl,
  findWechatAlbumUrl,
  parseAlbumUrl
} from '@shared/haru/wechat-album'
import { formatCstDate, isWithinMaxAge } from '@shared/tft/lineup-freshness'
import { computed, reactive, ref } from 'vue'

import { lineupMaxAge } from './use-lineup-age'

import {
  compressImage,
  dataUrlToBlob,
  isDismissedLineup,
  undismissLineup,
  useMyLineups
} from './use-my-lineups'
import { useTeamCode } from './use-team-code'

/**
 * 我的阵容 · 公众号合集（模块级单例）。
 * 原来写在 MyLineups.vue 里，只有打开「我的阵容」时才会自动更新；
 * 抽出来后阵容页的「获取最新」也能触发一次合集更新，并拿到新增数量。
 */

export type ImportedArticle = WechatArticle & { images: string[]; failedImages: number }

export interface WechatSource {
  /** 汇总文章地址，或合集（专辑）地址 */
  url: string
  name: string
  /** album：公众号合集（专辑），每次读最新文章列表；没有 = 固定的一篇汇总文章 */
  kind?: 'article' | 'album'
  /** 从汇总文章升级成合集前的来源 key：之前从它加入的阵容仍算这个来源 */
  legacyKeys?: string[]
  lastAt?: number
  /** 上次读到的档位分组（打开时先显示它，再后台刷新） */
  groups?: WechatTierGroup[]
}

export interface FetchTask {
  url: string
  label: string
  tier: string
  source: string
  /** 用户手动点的「获取」：不受「不再自动导入」限制 */
  manual?: boolean
  /** 合集（专辑）里的文章：读到的是汇总文章（没有阵容码、链着很多篇）时展开它的 S 级链接 */
  expand?: boolean
}

interface Job {
  tasks: FetchTask[]
  done: number
  total: number
  current: string
  needVerify: boolean
  added: number
  /** 超出「只收近 N 天」被跳过的篇数 */
  tooOld: number
  stopped: boolean
}

export interface CollectionSyncResult {
  /** 真的去读了合集（自动更新关着且非强制时为 false） */
  checked: boolean
  added: number
  needVerify: boolean
  /** 已有获取任务在跑，本次没有开始新的 */
  busy?: boolean
}

const SOURCES_KEY = 'haru-wechat-sources-v2'
const DEFAULT_SOURCES: WechatSource[] = [
  { url: 'https://mp.weixin.qq.com/s/p_1kHS7P7cdWWNrMK6_0dA', name: '云顶S19最强阵容一图汇总' },
  { url: 'https://mp.weixin.qq.com/s/ZiUdfj2b5Q5DDC3FZbKaiA', name: '小鱼一图流 · S19铲榜' }
]
const AUTO_KEY = 'haru-wechat-auto-v1'
const AUTO_AT_KEY = 'haru-wechat-auto-at-v1'
const AUTO_EVERY = 3 * 3600_000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const articleKey = wechatArticleKey
export const isNeedVerify = (e: any) => /NEED_VERIFY|验证/.test(e?.message ?? String(e))

const sources = ref<WechatSource[]>(
  (() => {
    try {
      const raw =
        localStorage.getItem(SOURCES_KEY) ?? localStorage.getItem('haru-wechat-sources-v1')
      return raw ? (JSON.parse(raw) as WechatSource[]) : DEFAULT_SOURCES.map((x) => ({ ...x }))
    } catch {
      return DEFAULT_SOURCES.map((x) => ({ ...x }))
    }
  })()
)
const saveSources = () => localStorage.setItem(SOURCES_KEY, JSON.stringify(sources.value))
export const isAlbumSource = (src: WechatSource) => src.kind === 'album' || !!parseAlbumUrl(src.url)
export const srcKey = (src: WechatSource) => {
  const album = parseAlbumUrl(src.url)
  return album ? albumKey(album) : articleKey(src.url)
}
const srcKeys = (src: WechatSource) => [srcKey(src), ...(src.legacyKeys ?? [])]
/** 「近 7 天」这种档位名：合集（专辑）来源按时间分两档 */
const recentLabel = () => (lineupMaxAge.value ? `近 ${lineupMaxAge.value} 天` : '最新')

const openedKey = ref<string | null>(null)
const loadingSource = ref(false)
const sourceError = ref('')
const sourceNeedVerify = ref(false)
const showAllTiers = ref(false)
const noCode = reactive(new Set<string>())
const failed = reactive(new Set<string>())
const job = ref<Job | null>(null)
const verifying = ref(false)
const autoSync = ref(localStorage.getItem(AUTO_KEY) !== '0')
const autoSyncing = ref(false)
const lastAutoAt = ref(Number(localStorage.getItem(AUTO_AT_KEY) || 0))

/**
 * 读过的文章发布时间（文章 key → ms）。超出「只收近 N 天」的不导入，
 * 下次自动更新也不再重读；放宽设置后又会落进窗口，自动重新获取。
 */
const DATES_KEY = 'haru-wechat-article-dates-v1'
const articleDates = reactive(
  new Map<string, number>(
    (() => {
      try {
        return Object.entries(JSON.parse(localStorage.getItem(DATES_KEY) || '{}')) as [string, number][]
      } catch {
        return []
      }
    })()
  )
)
const rememberDate = (key: string, at: number | null | undefined) => {
  if (!at) return
  articleDates.set(key, at)
  // 只留最近 500 篇
  const entries = [...articleDates.entries()].sort((a, b) => b[1] - a[1]).slice(0, 500)
  localStorage.setItem(DATES_KEY, JSON.stringify(Object.fromEntries(entries)))
}
/** 已知发布时间且超出窗口 */
export const isKnownTooOld = (key: string) => {
  const at = articleDates.get(key)
  return !!at && !isWithinMaxAge(at, lineupMaxAge.value)
}
/** 文章是否太旧（没有发布时间的不算） */
export const articleTooOld = (publishedAt: number | null | undefined) =>
  !!publishedAt && !isWithinMaxAge(publishedAt, lineupMaxAge.value)
export const tooOldNote = (publishedAt: number) =>
  `发布于 ${formatCstDate(publishedAt)}，超过近 ${lineupMaxAge.value} 天，没有导入（可在设置→云顶放宽）`

let ipc: AkariIpcRenderer | null = null
let ensureTeamPlanner: () => Promise<unknown> = async () => null
let autoTimer: number | null = null

const readArticle = (url: string) =>
  ipc!.call<ImportedArticle>(HARU_NEWS_NAMESPACE, 'importWechatArticle', url)
const readAlbum = (url: string) =>
  ipc!.call<WechatAlbum>(HARU_NEWS_NAMESPACE, 'readWechatAlbum', url, lineupMaxAge.value)
const openExternal = (url: string) => void ipc?.call(HARU_NEWS_NAMESPACE, 'openExternal', url)
/** 1.6.97：在外部浏览器打开原文（不在应用里开验证窗口），返回是否打开了 */
const openVerify = (url: string) =>
  ipc!.call<boolean>(HARU_NEWS_NAMESPACE, 'openWechatVerify', url)
/** 1.6.97：点过一次「去验证」（已在浏览器打开原文）；再点就是「重试」 */
const verifyOpened = ref(false)

/** 公众号文章的来源信息（存进我的阵容，卡片上显示来源和日期） */
export const articleMeta = (a: ImportedArticle) => ({
  author: a.author || undefined,
  articleUrl: a.url || undefined,
  publishedAt: a.publishedAt ?? undefined
})

export const toImages = async (a: ImportedArticle) => {
  const images: string[] = []
  for (const d of a.images) {
    try {
      images.push(await compressImage(dataUrlToBlob(d), 2000, 0.9))
    } catch {
      // 跳过读不了的图
    }
  }
  return images
}

export function useWechatCollections() {
  if (!ipc) ipc = useInstance(AkariIpcRenderer)
  const teamCode = useTeamCode()
  ensureTeamPlanner = teamCode.ensureTeamPlanner
  const { list, save, removeWhere, ensureLoaded } = useMyLineups()

  const articleKeysInList = computed(
    () => new Set(list.value.map((x) => x.articleKey).filter(Boolean) as string[])
  )
  const hasArticle = (url: string) => articleKeysInList.value.has(articleKey(url))
  const countFrom = (src: WechatSource) => {
    const keys = srcKeys(src)
    return list.value.filter((x) => !!x.source && keys.includes(x.source)).length
  }

  const addSourceUrl = (url: string, name = '') => {
    const album = parseAlbumUrl(url)
    const key = album ? albumKey(album) : articleKey(url)
    let src = sources.value.find((x) => srcKeys(x).includes(key))
    if (!src) {
      sources.value.push({ url, name, ...(album ? { kind: 'album' as const } : {}) })
      saveSources()
      src = sources.value[sources.value.length - 1]
    }
    return src
  }

  /** 删掉某个合集加进来的所有阵容 */
  const clearBatch = async (key: string) => {
    const n = await removeWhere((x) => x.source === key)
    if (n) toast({ kind: 'info', title: `已移除旧合集的 ${n} 套阵容` })
  }

  const removeSource = async (src: WechatSource) => {
    for (const k of srcKeys(src)) await clearBatch(k)
    sources.value = sources.value.filter((x) => x !== src)
    if (openedKey.value === srcKey(src)) openedKey.value = null
    saveSources()
  }

  /** 合集（专辑）：读最新文章列表，按「近 N 天 / 更早」分两档；记下每篇的发布时间 */
  const loadAlbum = async (src: WechatSource) => {
    const album = await readAlbum(src.url)
    for (const a of album.articles) rememberDate(articleKey(a.url), a.createdAt)
    const recent = album.articles.filter((a) => !articleTooOld(a.createdAt))
    const older = album.articles.filter((a) => articleTooOld(a.createdAt))
    const item = (a: WechatAlbum['articles'][number]) => ({
      url: a.url,
      label: `${a.title}${a.createdAt ? `（${formatCstDate(a.createdAt).slice(5)}）` : ''}`
    })
    src.kind = 'album'
    src.name = [album.nickname, album.title].filter(Boolean).join(' · ') || src.name
    src.groups = [
      { label: recentLabel(), top: true, items: recent.map(item) },
      ...(older.length ? [{ label: '更早', top: false, items: older.map(item) }] : [])
    ]
    src.lastAt = Date.now()
    saveSources()
  }

  /** 汇总文章属于某个合集（专辑）时，把来源升级成合集，以后每次读合集里最新的文章 */
  const upgradeToAlbum = (src: WechatSource, albums: WechatAlbumRef[]) => {
    const pick =
      albums.find((x) => /阵容|一图|汇总|铲榜|云顶/.test(x.title ?? '')) ?? albums[0]
    const oldKey = srcKey(src)
    const wasOpen = openedKey.value === oldKey
    src.legacyKeys = [...new Set([...(src.legacyKeys ?? []), oldKey])]
    src.url = albumPageUrl(pick)
    src.kind = 'album'
    if (pick.title) src.name = pick.title
    if (wasOpen) openedKey.value = srcKey(src)
    toast({ kind: 'success', title: `已升级为公众号合集「${pick.title || pick.albumId}」`, sub: '以后自动读合集里最新的文章' })
  }

  const loadSource = async (src: WechatSource, force = false) => {
    if (src.groups && !force) return
    loadingSource.value = true
    sourceError.value = ''
    sourceNeedVerify.value = false
    try {
      if (isAlbumSource(src)) {
        await loadAlbum(src)
        return
      }
      const a = await readArticle(src.url)
      if (a.albums?.length) {
        upgradeToAlbum(src, a.albums)
        await sleep(800)
        await loadAlbum(src)
        return
      }
      if (a.code || !a.links.length) {
        sourceError.value = '这篇是单篇阵容，不是合集，用上面「单篇阵容」导入'
        return
      }
      src.name = a.title || src.name
      src.groups = wechatTierGroups(a)
      src.lastAt = Date.now()
      saveSources()
    } catch (e: any) {
      sourceNeedVerify.value = isNeedVerify(e)
      sourceError.value = sourceNeedVerify.value ? '微信要求验证' : `读取失败：${e?.message ?? e}`
    } finally {
      loadingSource.value = false
    }
  }

  const toggleSource = async (src: WechatSource) => {
    if (openedKey.value === srcKey(src)) {
      openedKey.value = null
      return
    }
    openedKey.value = srcKey(src)
    showAllTiers.value = false
    await loadSource(src)
  }

  /** 换地址：新合集替换旧的，旧合集加进来的阵容自动批量移除 */
  const replaceSourceUrl = async (src: WechatSource, raw: string) => {
    const url = findWechatAlbumUrl(raw) ?? findWechatUrl(raw)
    if (!url) {
      toast({ kind: 'error', title: '不是公众号文章或合集链接' })
      return
    }
    const album = parseAlbumUrl(url)
    if ((album ? albumKey(album) : articleKey(url)) === srcKey(src)) return
    if (job.value) stopJob()
    const oldKey = srcKey(src)
    for (const k of srcKeys(src)) await clearBatch(k)
    src.url = url
    src.kind = album ? 'album' : undefined
    src.legacyKeys = undefined
    src.name = ''
    src.groups = undefined
    src.lastAt = undefined
    saveSources()
    if (openedKey.value === oldKey) openedKey.value = null
    await toggleSource(src)
  }

  const verifySource = async (src: WechatSource) => {
    verifying.value = true
    try {
      if (!verifyOpened.value) {
        // 第一次点：在浏览器打开原文，由用户自己处理；回来再点一次重试
        if (await openVerify(src.url)) {
          verifyOpened.value = true
          toast({ kind: 'info', title: '已在浏览器打开原文', sub: '微信放行后回来点「重试」' })
        }
        return
      }
      await loadSource(src, true)
      if (!sourceNeedVerify.value) verifyOpened.value = false
    } finally {
      verifying.value = false
    }
  }

  // ---- 获取任务：逐篇读取，可中断；遇到验证暂停，点「去验证」后接着来 ----
  /** 跑到结束、暂停（要验证）或中断时返回 */
  const runJob = async () => {
    const j = job.value
    if (!j) return
    await ensureLoaded()
    await ensureTeamPlanner()
    const known = new Set(list.value.map((x) => x.code.trim()))
    while (j.done < j.total) {
      if (j.stopped || job.value !== j) return
      const t = j.tasks[j.done]
      const key = articleKey(t.url)
      j.current = t.label || `第 ${j.done + 1} 篇`
      if (!hasArticle(t.url)) {
        try {
          const a = await readArticle(t.url)
          if (j.stopped) return
          failed.delete(key)
          rememberDate(key, a.publishedAt)
          if (t.manual && a.code) undismissLineup({ code: a.code })
          if (articleTooOld(a.publishedAt)) {
            j.tooOld++
          } else if (!t.manual && isDismissedLineup({ code: a.code, articleKey: key })) {
            // 删除 / 清空过的阵容码：自动更新不再加回来
          } else if (!a.code && t.expand && a.links.length > 1) {
            // 合集里的这篇是汇总文章：把它 S 级（或第一档）的单篇加进任务
            const groups = wechatTierGroups(a)
            const tops = groups.some((g) => g.top) ? groups.filter((g) => g.top) : groups.slice(0, 1)
            const queued = new Set(j.tasks.map((x) => articleKey(x.url)))
            for (const g of tops)
              for (const it of g.items) {
                const k = articleKey(it.url)
                if (queued.has(k) || hasArticle(it.url) || isKnownTooOld(k)) continue
                if (!t.manual && isDismissedLineup({ articleKey: k })) continue
                queued.add(k)
                j.tasks.push({ url: it.url, label: it.label, tier: g.label, source: t.source, manual: t.manual })
              }
            j.total = j.tasks.length
            noCode.add(key)
          } else if (!a.code) {
            noCode.add(key)
          } else if (known.has(a.code)) {
            // 同一套阵容已经手动加过：补上来源，算作已加入
            const same = list.value.find((x) => x.code.trim() === a.code)
            if (same && !same.articleKey)
              await save({ ...same, source: t.source, articleKey: key, tier: t.tier, ...articleMeta(a) })
          } else {
            const name = t.label && t.label.length >= 2 ? `${t.label}｜${a.title}` : a.title
            await save({
              name: name.slice(0, 40),
              code: a.code,
              images: await toImages(a),
              source: t.source,
              articleKey: key,
              tier: t.tier,
              ...articleMeta(a)
            })
            known.add(a.code)
            j.added++
          }
        } catch (e: any) {
          if (isNeedVerify(e)) {
            j.needVerify = true
            return // 等用户点「去验证」
          }
          failed.add(key)
        }
        if (j.done + 1 < j.total) await sleep(1200 + Math.random() * 800) // 别太快，免得被微信拦
      }
      j.done++
    }
    if (job.value === j) {
      toast({
        kind: 'success',
        title: `合集获取完成，新增 ${j.added} 套阵容`,
        sub: j.tooOld ? `${j.tooOld} 篇超过近 ${lineupMaxAge.value} 天，已跳过` : undefined
      })
      job.value = null
    }
  }

  const startJob = (tasks: FetchTask[]) => {
    job.value = {
      tasks,
      done: 0,
      total: tasks.length,
      current: '',
      needVerify: false,
      added: 0,
      tooOld: 0,
      stopped: false
    }
    return job.value
  }

  const fetchItems = (src: WechatSource, tier: string, items: { url: string; label: string }[]) => {
    if (job.value) return
    const tasks = items
      .filter((it) => !hasArticle(it.url) && !isKnownTooOld(articleKey(it.url)))
      .map((it) => ({
        url: it.url,
        label: it.label,
        tier,
        source: srcKey(src),
        manual: true,
        expand: isAlbumSource(src)
      }))
    if (!tasks.length) return
    // 手动点「获取」= 用户又想要了：撤销「不再自动导入」
    tasks.forEach((t) => {
      noCode.delete(articleKey(t.url))
      undismissLineup({ articleKey: articleKey(t.url) })
    })
    startJob(tasks)
    void runJob()
  }
  const fetchGroup = (src: WechatSource, g: WechatTierGroup) => fetchItems(src, g.label, g.items)

  function stopJob() {
    if (!job.value) return
    job.value.stopped = true
    toast({ kind: 'info', title: `已中断，新增 ${job.value.added} 套` })
    job.value = null
  }

  const verifyAndResume = async () => {
    const j = job.value
    if (!j) return
    verifying.value = true
    try {
      if (!verifyOpened.value) {
        if (await openVerify(j.tasks[j.done].url)) {
          verifyOpened.value = true
          toast({ kind: 'info', title: '已在浏览器打开原文', sub: '微信放行后回来点「重试」' })
        }
        return
      }
      verifyOpened.value = false
      j.needVerify = false
      void runJob()
    } finally {
      verifying.value = false
    }
  }

  /**
   * 自动更新：重读合集，把最高档位里新出的阵容码加进来。
   * force=true（立即更新 / 获取最新）时不看开关和间隔；等获取任务跑完才返回，带新增数量。
   */
  const runAutoSync = async (force = false): Promise<CollectionSyncResult> => {
    if (autoSyncing.value || job.value) return { checked: false, added: 0, needVerify: false, busy: true }
    if (!autoSync.value && !force) return { checked: false, added: 0, needVerify: false }
    if (!force && Date.now() - lastAutoAt.value < AUTO_EVERY)
      return { checked: false, added: 0, needVerify: false }
    autoSyncing.value = true
    let started: Job | null = null
    try {
      await ensureLoaded()
      const tasks: FetchTask[] = []
      for (const src of sources.value) {
        await loadSource(src, true)
        if (sourceNeedVerify.value) break // 微信要验证：停下，等用户点「去验证」
        const groups = src.groups ?? []
        const tops = groups.some((g) => g.top) ? groups.filter((g) => g.top) : groups.slice(0, 1)
        for (const g of tops) {
          for (const it of g.items) {
            if (hasArticle(it.url) || noCode.has(articleKey(it.url))) continue
            if (isKnownTooOld(articleKey(it.url))) continue
            if (isDismissedLineup({ articleKey: articleKey(it.url) })) continue
            if (tasks.some((t) => articleKey(t.url) === articleKey(it.url))) continue
            tasks.push({
              url: it.url,
              label: it.label,
              tier: g.label,
              source: srcKey(src),
              expand: isAlbumSource(src)
            })
          }
        }
        await sleep(800)
      }
      lastAutoAt.value = Date.now()
      localStorage.setItem(AUTO_AT_KEY, String(lastAutoAt.value))
      if (tasks.length && !job.value) started = startJob(tasks)
    } finally {
      autoSyncing.value = false
    }
    if (started) await runJob()
    return {
      checked: true,
      added: started?.added ?? 0,
      needVerify: sourceNeedVerify.value || !!started?.needVerify
    }
  }

  const setAutoSync = (v: boolean) => {
    autoSync.value = v
    localStorage.setItem(AUTO_KEY, v ? '1' : '0')
    if (v) void runAutoSync()
  }

  if (autoTimer === null) {
    autoTimer = window.setInterval(() => void runAutoSync(), 10 * 60_000)
  }

  /** 合集里已经找不到的文章 = 作者撤下或换掉了 */
  const liveArticleKeys = computed(() => {
    const m = new Map<string, Set<string>>()
    for (const src of sources.value) {
      // 合集（专辑）只列最新的一部分，读不到不代表撤下
      if (!src.groups || isAlbumSource(src)) continue
      m.set(srcKey(src), new Set(src.groups.flatMap((g) => g.items.map((it) => articleKey(it.url)))))
    }
    return m
  })
  const isRetired = (item: { source?: string; articleKey?: string }) => {
    if (!item.source || !item.articleKey) return false
    const live = liveArticleKeys.value.get(item.source)
    return !!live && !live.has(item.articleKey)
  }

  return {
    sources,
    saveSources,
    openedKey,
    loadingSource,
    sourceError,
    sourceNeedVerify,
    showAllTiers,
    noCode,
    failed,
    job,
    verifying,
    verifyOpened,
    autoSync,
    autoSyncing,
    lastAutoAt,
    readArticle,
    openExternal,
    openVerify,
    hasArticle,
    isKnownTooOld,
    isAlbumSource,
    countFrom,
    addSourceUrl,
    removeSource,
    loadSource,
    toggleSource,
    replaceSourceUrl,
    verifySource,
    fetchItems,
    fetchGroup,
    stopJob,
    verifyAndResume,
    runAutoSync,
    setAutoSync,
    isRetired
  }
}
