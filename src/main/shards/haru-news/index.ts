import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  type ActivitiesResult,
  type ActivityItem,
  type AramPatchNotes,
  type AramPatchNotesResult,
  HARU_NEWS_NAMESPACE,
  type NewsListItem,
  TENCENT_HERO_LIST_URL,
  TENCENT_NEWS_CONTENT_URL,
  TENCENT_NEWS_DETAIL_URL,
  TENCENT_NEWS_LIST_URL,
  TENCENT_NEWS_TARGETS,
  attachChampionIds,
  dedupeNews,
  extractActivityPeriod,
  findPatchNotes,
  htmlToText,
  isActivityTitle,
  normalizeUrl,
  parseHeroList,
  parseNewsList,
  parsePatchPage,
  sniffCharset,
  sortActivities,
  summarize
} from '@shared/haru/news'
import {
  type WechatArticle,
  isWechatArticleUrl,
  isWechatBlockedPage,
  parseWechatArticle
} from '@shared/haru/wechat'
import axios from 'axios'
import { app } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'

const CACHE_TTL = 30 * 60 * 1000
const DISK_CACHE_FILE = 'haru-news-cache.json'
const TIMEOUT = 15000
const MAX_ACTIVITY_DOCS = 24
const CONCURRENCY = 4
/** 没写活动时间的公告，超过这么久就不显示了 */
const UNDATED_MAX_AGE = 30 * 24 * 3600 * 1000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

interface DiskCache {
  patches?: AramPatchNotesResult
  activities?: ActivitiesResult
}

/**
 * 版本资讯（海克斯大乱斗 + 装备调整）与活动聚合，数据来自腾讯国服官网公告。
 * 接口没有 CORS 头，所以在主进程请求；失败时返回上次缓存（内存 + 磁盘）。
 */
@Shard(HaruNewsMain.id)
export class HaruNewsMain implements IAkariShardInitDispose {
  static id = HARU_NEWS_NAMESPACE

  private readonly _logger: AkariLogger
  private _disk: DiskCache = {}
  private _patchesPending: Promise<AramPatchNotesResult> | null = null
  private _activitiesPending: Promise<ActivitiesResult> | null = null

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain
  ) {
    this._logger = loggerFactory.create(HaruNewsMain.id)
  }

  private get _diskPath() {
    return join(app.getPath('userData'), DISK_CACHE_FILE)
  }

  async onInit() {
    try {
      this._disk = JSON.parse(await readFile(this._diskPath, 'utf-8')) ?? {}
    } catch {
      this._disk = {}
    }

    this._ipc.onCall(HaruNewsMain.id, 'getAramPatchNotes', (_, force?: boolean) =>
      this.getAramPatchNotes(!!force)
    )
    this._ipc.onCall(HaruNewsMain.id, 'getActivities', (_, force?: boolean) =>
      this.getActivities(!!force)
    )
    this._ipc.onCall(HaruNewsMain.id, 'importWechatArticle', (_, url: string) =>
      this.importWechatArticle(url)
    )
  }

  private _save() {
    writeFile(this._diskPath, JSON.stringify(this._disk)).catch((e) =>
      this._logger.warn('Failed to save news cache', e)
    )
  }

  // -------------------------------------------------------------------------
  // 网络

  private async _getJson(url: string) {
    const { data } = await axios.get(url, {
      timeout: TIMEOUT,
      responseType: 'text',
      headers: { 'User-Agent': UA, Referer: 'https://lol.qq.com/' }
    })
    if (typeof data !== 'string') return data
    // 兼容 jsonp / 前缀
    const start = data.indexOf('{')
    return JSON.parse(start > 0 ? data.slice(start, data.lastIndexOf('}') + 1) : data)
  }

  private async _getHtml(url: string) {
    try {
      return await this._getHtmlOnce(url)
    } catch {
      // 官网偶尔慢 / 超时：再试一次
      return await this._getHtmlOnce(url)
    }
  }

  private async _getHtmlOnce(url: string) {
    const res = await axios.get<ArrayBuffer>(normalizeUrl(url), {
      timeout: TIMEOUT,
      responseType: 'arraybuffer',
      maxRedirects: 5,
      headers: { 'User-Agent': UA, Referer: 'https://lol.qq.com/' }
    })
    const buf = Buffer.from(res.data)
    const headerCharset = /charset=([\w-]+)/i.exec(String(res.headers['content-type'] ?? ''))?.[1]
    const charset = (headerCharset ?? sniffCharset(buf.subarray(0, 4096).toString('latin1'), url))
      .toLowerCase()
      .replace(/^gb2312$/, 'gbk')
    try {
      return new TextDecoder(charset).decode(buf)
    } catch {
      return new TextDecoder('utf-8').decode(buf)
    }
  }

  private async _listNews(pages = 1): Promise<NewsListItem[]> {
    const tasks: Promise<NewsListItem[]>[] = []
    for (const target of TENCENT_NEWS_TARGETS) {
      for (let page = 1; page <= pages; page++) {
        tasks.push(
          this._getJson(TENCENT_NEWS_LIST_URL(target, page))
            .then(parseNewsList)
            .catch((e) => {
              this._logger.warn(`News list failed (target ${target}, page ${page})`, e?.message)
              return []
            })
        )
      }
    }
    const all = (await Promise.all(tasks)).flat()
    return dedupeNews(all)
  }

  /** 公告正文：内容接口直接给正文，或给出跳转地址（官网新闻页 / 活动页） */
  private async _content(docId: string): Promise<{ html: string; redirect: string | null }> {
    const raw = await this._getJson(TENCENT_NEWS_CONTENT_URL(docId))
    const r = raw?.data?.result ?? {}
    const redirect = typeof r.sRedirectURL === 'string' && r.sRedirectURL ? r.sRedirectURL : null
    if (redirect) {
      try {
        return { html: await this._getHtml(redirect), redirect }
      } catch (e: any) {
        this._logger.warn(`Fetch article page failed: ${redirect}`, e?.message)
        return { html: String(r.sContent ?? ''), redirect }
      }
    }
    return { html: String(r.sContent ?? ''), redirect: null }
  }

  // -------------------------------------------------------------------------
  // 版本资讯

  getAramPatchNotes(force = false): Promise<AramPatchNotesResult> {
    const cached = this._disk.patches
    if (!force && cached && !cached.stale && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return Promise.resolve(cached)
    }
    if (!this._patchesPending) {
      this._patchesPending = this._loadPatchNotes(force).finally(() => (this._patchesPending = null))
    }
    return this._patchesPending
  }

  private async _loadPatchNotes(force: boolean): Promise<AramPatchNotesResult> {
    try {
      let candidates = findPatchNotes(await this._listNews(1))
      if (candidates.length < 2) candidates = findPatchNotes(await this._listNews(3))
      if (!candidates.length) throw new Error('没有在官网公告里找到版本更新公告')

      const heroesPromise = this._getJson(TENCENT_HERO_LIST_URL)
        .then(parseHeroList)
        .catch(() => [])

      const prevByVersion = new Map(
        (this._disk.patches?.patches ?? []).map((p) => [p.version, p] as const)
      )
      const patches: AramPatchNotes[] = []
      for (const c of candidates.slice(0, 2)) {
        // 已经成功解析过的版本公告内容不会再变，直接用缓存
        const prev = prevByVersion.get(c.version)
        if (prev && prev.docId === c.item.docId && !force) {
          patches.push(prev)
          continue
        }
        try {
          const { html, redirect } = await this._content(c.item.docId)
          const parsed = parsePatchPage(html, {
            version: c.version,
            docId: c.item.docId,
            url: redirect ?? TENCENT_NEWS_DETAIL_URL(c.item.docId),
            publishedAt: c.item.time
          })
          if (parsed) patches.push(parsed)
          else {
            this._logger.warn(`Patch ${c.version}: no 海克斯大乱斗 / 装备 section found`)
            if (prev) patches.push(prev)
          }
        } catch (e: any) {
          this._logger.warn(`Patch ${c.version} failed`, e?.message)
          if (prev) patches.push(prev)
        }
      }
      if (!patches.length) throw new Error('版本公告正文获取失败')

      const heroes = await heroesPromise
      for (const p of patches) attachChampionIds(p.groups, heroes)

      const result: AramPatchNotesResult = { patches, fetchedAt: Date.now(), stale: false }
      this._disk.patches = result
      this._save()
      this._logger.info(`Patch notes loaded: ${patches.map((p) => p.version).join(', ')}`)
      return result
    } catch (e: any) {
      this._logger.warn('Load patch notes failed', e?.message)
      const prev = this._disk.patches
      return prev
        ? { ...prev, stale: true, error: e?.message }
        : { patches: [], fetchedAt: Date.now(), stale: true, error: e?.message ?? '获取失败' }
    }
  }

  // -------------------------------------------------------------------------
  // 活动

  getActivities(force = false): Promise<ActivitiesResult> {
    const cached = this._disk.activities
    if (!force && cached && !cached.stale && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return Promise.resolve({ ...cached, items: sortActivities(cached.items, Date.now()) })
    }
    if (!this._activitiesPending) {
      this._activitiesPending = this._loadActivities().finally(
        () => (this._activitiesPending = null)
      )
    }
    return this._activitiesPending
  }

  private async _activityOf(item: NewsListItem): Promise<ActivityItem | null> {
    const publishedYear = Number(item.time.slice(0, 4)) || new Date().getFullYear()
    let text = ''
    let redirect: string | null = null
    try {
      const c = await this._content(item.docId)
      redirect = c.redirect
      text = htmlToText(c.html)
    } catch (e: any) {
      this._logger.warn(`Activity ${item.docId} content failed`, e?.message)
    }
    const period = text ? extractActivityPeriod(text, publishedYear) : null
    // 跳到活动页本身（/act/）更直接；跳到新闻页的就用新闻详情
    const url =
      redirect && /\/act\//.test(redirect) ? normalizeUrl(redirect) : TENCENT_NEWS_DETAIL_URL(item.docId)
    return {
      docId: item.docId,
      title: item.title,
      url,
      publishedAt: item.time,
      cover: item.cover,
      startAt: period?.startAt ?? null,
      endAt: period?.endAt ?? null,
      summary: summarize(text)
    }
  }

  private async _loadActivities(): Promise<ActivitiesResult> {
    try {
      const list = await this._listNews(2)
      if (!list.length) throw new Error('官网公告列表获取失败')

      const now = Date.now()
      const prevById = new Map(
        (this._disk.activities?.items ?? []).map((i) => [i.docId, i] as const)
      )
      const candidates = list
        .filter((i) => isActivityTitle(i.title))
        .filter((i) => {
          const t = Date.parse(i.time.replace(' ', 'T') + '+08:00')
          return !Number.isFinite(t) || now - t < 120 * 24 * 3600 * 1000
        })
        .slice(0, MAX_ACTIVITY_DOCS)

      const out: ActivityItem[] = []
      let cursor = 0
      const worker = async () => {
        while (cursor < candidates.length) {
          const item = candidates[cursor++]
          // 已经解析出截止时间的公告不用重复抓正文
          const prev = prevById.get(item.docId)
          const act = prev?.endAt ? prev : await this._activityOf(item)
          if (act) out.push(act)
        }
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, worker))

      const items = sortActivities(
        out.filter((a) => {
          if (a.endAt) return true
          const t = Date.parse(a.publishedAt.replace(' ', 'T') + '+08:00')
          return !Number.isFinite(t) || now - t < UNDATED_MAX_AGE
        }),
        now
      )
      const result: ActivitiesResult = { items, fetchedAt: now, stale: false }
      this._disk.activities = result
      this._save()
      this._logger.info(`Activities loaded: ${items.length}`)
      return result
    } catch (e: any) {
      this._logger.warn('Load activities failed', e?.message)
      const prev = this._disk.activities
      return prev
        ? { ...prev, items: sortActivities(prev.items, Date.now()), stale: true, error: e?.message }
        : { items: [], fetchedAt: Date.now(), stale: true, error: e?.message ?? '获取失败' }
    }
  }

  // -------------------------------------------------------------------------
  // 公众号阵容文章

  /**
   * 读公众号文章：标题、阵容码、正文图片。图片在主进程下载后以 data URL 返回
   * （微信图床会拦截带外站 Referer 的请求，渲染进程直接引用会显示「图片不可引用」）。
   */
  async importWechatArticle(
    url: string
  ): Promise<WechatArticle & { images: string[]; failedImages: number }> {
    if (!isWechatArticleUrl(url)) throw new Error('不是公众号文章链接（mp.weixin.qq.com/s/…）')
    const { data: html } = await axios.get<string>(url.trim(), {
      timeout: TIMEOUT,
      responseType: 'text',
      headers: { 'User-Agent': UA }
    })
    if (isWechatBlockedPage(String(html))) {
      throw new Error('微信要求验证（访问太频繁），等一会儿再试')
    }
    const article = parseWechatArticle(String(html), url.trim())
    if (!article.title && !article.imageUrls.length) {
      throw new Error('没读到文章内容（可能已删除，或需要在微信里打开）')
    }

    const images: string[] = []
    let failedImages = 0
    // 汇总文章（没有阵容码、只有一串链接）：图片只是小图标，不下载，由渲染进程逐篇导入
    const isIndex = !article.code && article.links.length > 0
    for (const src of isIndex ? [] : article.imageUrls.slice(0, 8)) {
      try {
        const res = await axios.get<ArrayBuffer>(src, {
          timeout: TIMEOUT,
          responseType: 'arraybuffer',
          headers: { 'User-Agent': UA }
        })
        const buf = Buffer.from(res.data)
        if (buf.length < 15 * 1024) continue // 太小的多半是二维码 / 装饰图
        const type = String(res.headers['content-type'] ?? 'image/jpeg').split(';')[0]
        images.push(`data:${type};base64,${buf.toString('base64')}`)
      } catch (e: any) {
        failedImages++
        this._logger.warn(`Wechat image failed: ${src}`, e?.message)
      }
    }
    this._logger.info(`Wechat article imported: ${article.title} (${images.length} images)`)
    return { ...article, images, failedImages }
  }
}
