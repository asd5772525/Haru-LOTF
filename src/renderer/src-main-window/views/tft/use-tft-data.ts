import type { TeamPlannerData } from '@shared/tft/team-code'
import {
  TENCENT_TFT_URLS,
  TFT_DATA_FILE_KEYS,
  type TftChess,
  type TftDataFileKey,
  type TftDataMeta,
  type TftEquip,
  type TftHex,
  type TftLineup,
  type TftTrait,
  alignLineupHeroIds,
  parseChess,
  parseEquips,
  parseHexes,
  parseLineups,
  parseLooseJson,
  parseMeta,
  parseTraits
} from '@shared/tft/tencent-data'
import { computed, ref, shallowRef } from 'vue'

/**
 * 云顶数据：腾讯官方资料库 + 客户端 Team Planner 英雄表
 * 模块级单例，各标签页共享；本地缓存（localStorage）用于秒开和离线兜底
 *
 * 自动同步：启动时、每 30 分钟、窗口重新获得焦点（距上次检查超过 5 分钟）时，
 * 对 6 个文件发 HEAD 请求比对 Last-Modified + Content-Length，只重新下载变了的文件，
 * 然后刷新内存里的数据和本地缓存，界面即时更新，不需要重启或发新版本。
 * 注：腾讯文件头部的 version/time 字段不一定随内容更新（19.2 更新时仍是 16.24 / 12-15），
 * 所以以 HTTP 头为准，version/time 只作参考。
 */

const CACHE_KEY = 'tft-tencent-data-v1'

/** 定时检查间隔 */
export const TFT_SYNC_INTERVAL = 30 * 60 * 1000
/** 窗口获得焦点时，距上次检查至少间隔这么久才再查 */
const FOCUS_MIN_GAP = 5 * 60 * 1000

interface CachedRaw {
  savedAt: number
  chess: any
  race: any
  job: any
  equip: any
  lineups: any
  hex?: any
  /** 各文件的 HTTP 版本戳（Last-Modified|Content-Length），旧缓存没有 */
  stamps?: Partial<Record<TftDataFileKey, string>>
}

const chess = shallowRef<TftChess[]>([])
const traits = shallowRef<TftTrait[]>([])
const equips = shallowRef<TftEquip[]>([])
const lineups = shallowRef<TftLineup[]>([])
const hexes = shallowRef<TftHex[]>([])
const meta = shallowRef<TftDataMeta | null>(null)
const savedAt = ref<number | null>(null)
const isLoading = ref(false)
const error = ref<string | null>(null)
const fromCache = ref(false)
/** 腾讯服务器上数据最后修改时间（各文件 Last-Modified 取最新），毫秒 */
const remoteUpdatedAt = ref<number | null>(null)
/** 上次成功检查更新的时间 */
const lastCheckedAt = ref<number | null>(null)

const teamPlanner = shallowRef<TeamPlannerData | null>(null)
const teamPlannerError = ref<string | null>(null)

let current: CachedRaw | null = null

function latestModified(stamps?: CachedRaw['stamps']) {
  let max = 0
  for (const v of Object.values(stamps ?? {})) {
    const t = Date.parse(String(v).split('|')[0])
    if (Number.isFinite(t) && t > max) max = t
  }
  return max || null
}

function apply(raw: CachedRaw) {
  current = raw
  const c = parseChess(raw.chess)
  chess.value = c
  traits.value = [...parseTraits(raw.race, 'race'), ...parseTraits(raw.job, 'job')]
  equips.value = parseEquips(raw.equip)
  lineups.value = alignLineupHeroIds(parseLineups(raw.lineups), c)
  hexes.value = raw.hex ? parseHexes(raw.hex) : []
  meta.value = parseMeta(raw.chess)
  savedAt.value = raw.savedAt
  remoteUpdatedAt.value = latestModified(raw.stamps)
}

function readCache(): CachedRaw | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    return cached ? JSON.parse(cached) : null
  } catch {
    return null
  }
}

function writeCache(raw: CachedRaw) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(raw))
  } catch {
    // 缓存写不进去不影响使用
  }
}

/** 每次请求都带不同的参数，绕过 CDN 和浏览器缓存（腾讯 CDN 不支持带条件头的跨域预检） */
const bust = (url: string) => `${url}?_=${Date.now()}`

async function fetchText(url: string, signal?: AbortSignal) {
  const res = await fetch(bust(url), { signal, cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return { data: parseLooseJson(await res.text()), stamp: stampOf(res) }
}

/** Last-Modified 和 Content-Length 都是跨域可读的响应头（ETag 不是） */
function stampOf(res: Response) {
  const lm = res.headers.get('last-modified') ?? ''
  const len = res.headers.get('content-length') ?? ''
  return lm || len ? `${lm}|${len}` : ''
}

async function headStamp(url: string) {
  const res = await fetch(bust(url), { method: 'HEAD', cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return stampOf(res)
}

export interface TftSyncResult {
  /** 数据有变化并已应用 */
  updated: boolean
  /** 重新下载了哪些文件 */
  changed: TftDataFileKey[]
  /** 本次之前内存里已经有数据（用于判断是否需要提示用户） */
  hadData: boolean
}

let syncPromise: Promise<TftSyncResult> | null = null

/**
 * 检查并同步腾讯数据。
 * - 没有任何数据，或 full=true：全部重新下载
 * - 否则先 HEAD 比对版本戳，只下载变化的文件；HEAD 失败时退回整份下载
 */
function sync(full = false): Promise<TftSyncResult> {
  if (syncPromise) return syncPromise

  syncPromise = (async () => {
    const base = current
    const hadData = chess.value.length > 0
    isLoading.value = true
    try {
      let keys: TftDataFileKey[] = [...TFT_DATA_FILE_KEYS]
      const fresh: Partial<Record<TftDataFileKey, string>> = {}
      if (base && !full) {
        try {
          const stamps = await Promise.all(
            TFT_DATA_FILE_KEYS.map((k) =>
              headStamp(TENCENT_TFT_URLS[k]).catch((e) => {
                // 强化符文文件挂了不影响其它数据
                if (k === 'hex') return base.stamps?.hex ?? ''
                throw e
              })
            )
          )
          TFT_DATA_FILE_KEYS.forEach((k, i) => (fresh[k] = stamps[i]))
          keys = TFT_DATA_FILE_KEYS.filter(
            (k) => !fresh[k] || !base.stamps?.[k] || fresh[k] !== base.stamps[k]
          )
        } catch {
          // HEAD 不可用（代理/网络异常）：整份重新下载
          keys = [...TFT_DATA_FILE_KEYS]
        }
      }

      if (keys.length === 0) {
        lastCheckedAt.value = Date.now()
        error.value = null
        fromCache.value = false
        return { updated: false, changed: [], hadData }
      }

      const results = await Promise.all(
        keys.map((k) =>
          fetchText(TENCENT_TFT_URLS[k]).catch((e) => {
            // 强化符文名称只用于显示阵容推荐，失败不影响其它数据
            if (k === 'hex') return null
            throw e
          })
        )
      )

      const next: CachedRaw = {
        ...(base ?? ({} as CachedRaw)),
        savedAt: Date.now(),
        stamps: { ...base?.stamps, ...fresh }
      }
      let changedContent = !base
      keys.forEach((k, i) => {
        const r = results[i]
        if (!r) return
        // 版本戳变了但内容一样（CDN 回源刷新时间）时不算更新
        if (!base || JSON.stringify(base[k]) !== JSON.stringify(r.data)) changedContent = true
        next[k] = r.data
        if (r.stamp) next.stamps![k] = r.stamp
      })

      apply(next)
      writeCache(next)
      fromCache.value = false
      error.value = null
      lastCheckedAt.value = Date.now()
      return { updated: changedContent, changed: keys, hadData }
    } catch (err: any) {
      error.value = err?.message ?? String(err)
      return { updated: false, changed: [], hadData }
    } finally {
      isLoading.value = false
      syncPromise = null
    }
  })()

  return syncPromise
}

/** 先用本地缓存秒开（之后由 sync 校验是否最新） */
function applyCacheIfEmpty() {
  if (chess.value.length > 0) return
  const cached = readCache()
  if (!cached) return
  try {
    apply(cached)
    fromCache.value = true
  } catch {
    // 缓存损坏，等网络数据
  }
}

/**
 * 打开页面时调用：已有数据直接返回；force=true（手动刷新）时整份重新下载
 */
async function load(force = false) {
  if (!force && chess.value.length > 0 && !fromCache.value) return
  applyCacheIfEmpty()
  await sync(force)
}

type UpdatedListener = (r: TftSyncResult) => void
const listeners = new Set<UpdatedListener>()
let timer: ReturnType<typeof setInterval> | null = null
let autoSyncRefs = 0

async function autoCheck() {
  const r = await sync()
  if (r.updated) for (const fn of listeners) fn(r)
}

const onFocus = () => {
  if (document.visibilityState === 'hidden') return
  if (lastCheckedAt.value && Date.now() - lastCheckedAt.value < FOCUS_MIN_GAP) return
  void autoCheck()
}

/**
 * 开启后台自动同步（主窗口启动时调用一次），返回停止函数。
 * onUpdated 在数据确实变化后触发，可用于弹出提示。
 */
export function startTftDataAutoSync(onUpdated?: UpdatedListener) {
  if (onUpdated) listeners.add(onUpdated)
  if (autoSyncRefs++ === 0) {
    applyCacheIfEmpty()
    void autoCheck()
    timer = setInterval(() => void autoCheck(), TFT_SYNC_INTERVAL)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
  }
  return () => {
    if (onUpdated) listeners.delete(onUpdated)
    if (--autoSyncRefs === 0) {
      if (timer) clearInterval(timer)
      timer = null
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }
}

async function loadTeamPlanner(getter: () => Promise<{ data: TeamPlannerData }>) {
  try {
    teamPlannerError.value = null
    const { data } = await getter()
    teamPlanner.value = data
  } catch (err: any) {
    teamPlannerError.value = err?.message ?? String(err)
  }
}

const chessById = computed(() => new Map(chess.value.map((c) => [c.heroId, c])))
const equipByKey = computed(() => new Map(equips.value.map((e) => [e.key, e])))
const hexByKey = computed(() => new Map(hexes.value.map((h) => [h.key, h])))

export function useTftData() {
  return {
    chess,
    traits,
    equips,
    lineups,
    hexes,
    hexByKey,
    meta,
    savedAt,
    isLoading,
    error,
    fromCache,
    remoteUpdatedAt,
    lastCheckedAt,
    teamPlanner,
    teamPlannerError,
    chessById,
    equipByKey,
    load,
    sync,
    loadTeamPlanner
  }
}
