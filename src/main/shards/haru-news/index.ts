import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  type ActivitiesResult,
  type ActivityItem,
  type AramPatchNotes,
  type AramPatchNotesResult,
  HARU_NEWS_NAMESPACE,
  type NewsListItem,
  TENCENT_CROSS_OFFICIAL_URL,
  TENCENT_HERO_LIST_URL,
  TENCENT_NEWS_CONTENT_URL,
  TENCENT_NEWS_DETAIL_URL,
  TENCENT_NEWS_EXTRA_TARGETS,
  TENCENT_NEWS_LIST_URL,
  TENCENT_NEWS_TARGETS,
  attachChampionIds,
  dedupeNews,
  detectFreebie,
  extractActivityPeriod,
  findPatchNotes,
  htmlToText,
  isActivityTitle,
  isTrustedExternalUrl,
  normalizeUrl,
  parseHeroList,
  parseNewsList,
  parsePatchPage,
  sniffCharset,
  sortActivities,
  summarize
} from '@shared/haru/news'
import {
  type TftHotfixNotes,
  type TftPatchNotes,
  type TftPatchNotesResult,
  findTftHotfixNotes,
  findTftPatchNotes,
  mergeTftHotfixes,
  parseTftHotfixLines,
  parseTftPatchExtras,
  parseTftPatchLines
} from '@shared/haru/tft-patch'
import {
  type WechatArticle,
  isWechatArticleUrl,
  isWechatBlockedPage,
  parseWechatArticle,
  unwrapWechatUrl
} from '@shared/haru/wechat'
import {
  type WechatAlbum,
  albumJsonUrl,
  albumPageUrl,
  mergeAlbumPages,
  parseAlbumJson,
  parseAlbumUrl,
  shouldLoadMore
} from '@shared/haru/wechat-album'
import { parsePatchReleaseAt } from '@shared/tft/lineup-freshness'
import axios from 'axios'
import { BrowserWindow, app, session, shell } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'

/** 合集网页加载完（验证通过）的判断 */
const ALBUM_READY_JS = `!!document.querySelector('.album__list, .album_list, [data-link], .album__item')`

/** 1.6.93：缓存里记的热补丁和现在列表里的是否同一批 */
const sameIds = (a: { docId: string }[] | undefined, b: { item: { docId: string } }[]) =>
  !!a && a.length === Math.min(b.length, 3) && a.every((x, i) => x.docId === b[i]?.item.docId)

const CACHE_TTL = 30 * 60 * 1000
const DISK_CACHE_FILE = 'haru-news-cache.json'
const TIMEOUT = 15000
const MAX_ACTIVITY_DOCS = 40
const CONCURRENCY = 4
/** 没写活动时间的公告，超过这么久就不显示了 */
const UNDATED_MAX_AGE = 30 * 24 * 3600 * 1000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

interface DiskCache {
  patches?: AramPatchNotesResult
  activities?: ActivitiesResult
  tftPatch?: TftPatchNotesResult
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
  private _tftPatchPending: Promise<TftPatchNotesResult> | null = null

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
    this._ipc.onCall(HaruNewsMain.id, 'getTftPatchNotes', (_, force?: boolean) =>
      this.getTftPatchNotes(!!force)
    )
    this._ipc.onCall(HaruNewsMain.id, 'getActivities', (_, force?: boolean) =>
      this.getActivities(!!force)
    )
    this._ipc.onCall(HaruNewsMain.id, 'openWechatVerify', async (_, rawUrl: string) => {
      const album = parseAlbumUrl(String(rawUrl))
      const url = album ? albumPageUrl(album) : (unwrapWechatUrl(rawUrl) ?? rawUrl)
      if (!album && !isWechatArticleUrl(url)) return false
      try {
        // 只打开窗口让用户自己完成验证（不绕过），完成后窗口自动关闭
        await this._loadInWindow(
          url.trim(),
          true,
          3 * 60 * 1000,
          album ? ALBUM_READY_JS : undefined
        )
        return true
      } catch {
        return false
      }
    })
    this._ipc.onCall(HaruNewsMain.id, 'openExternal', (_, url: string) => {
      if (isTrustedExternalUrl(String(url).trim())) void shell.openExternal(String(url).trim())
    })
    this._ipc.onCall(HaruNewsMain.id, 'importWechatArticle', (_, url: string) =>
      this.importWechatArticle(url)
    )
    this._ipc.onCall(HaruNewsMain.id, 'readWechatAlbum', (_, url: string, maxAgeDays?: number) =>
      this.readWechatAlbum(url, Number(maxAgeDays) || 0)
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
    // 更多来源：掌盟内容库「官方」频道 + 官网社区
    tasks.push(
      this._getJson(TENCENT_CROSS_OFFICIAL_URL(pages > 1 ? 120 : 60))
        .then(parseNewsList)
        .catch((e) => {
          this._logger.warn('News list failed (cross official)', e?.message)
          return []
        })
    )
    for (const target of TENCENT_NEWS_EXTRA_TARGETS) {
      tasks.push(
        this._getJson(TENCENT_NEWS_LIST_URL(target, 1))
          .then(parseNewsList)
          .catch(() => [])
      )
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
      this._patchesPending = this._loadPatchNotes(force).finally(
        () => (this._patchesPending = null)
      )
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
  // 云顶版本公告（弈子 / 羁绊强弱改动）

  getTftPatchNotes(force = false): Promise<TftPatchNotesResult> {
    const cached = this._disk.tftPatch
    if (!force && cached && !cached.stale && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return Promise.resolve(cached)
    }
    if (!this._tftPatchPending) {
      this._tftPatchPending = this._loadTftPatch(force).finally(
        () => (this._tftPatchPending = null)
      )
    }
    return this._tftPatchPending
  }

  private async _loadTftPatch(force: boolean): Promise<TftPatchNotesResult> {
    const prev = this._disk.tftPatch
    try {
      let list = await this._listNews(1)
      let candidates = findTftPatchNotes(list)
      if (!candidates.length) {
        list = await this._listNews(3)
        candidates = findTftPatchNotes(list)
      }
      if (!candidates.length) throw new Error('没有在官网公告里找到云顶之弈版本更新公告')
      const c = candidates[0]
      // 1.6.93：这个版本之后发的「不停机更新」热补丁
      const hotfixItems = findTftHotfixNotes(list).filter(
        (h) => String(h.item.time) > String(c.item.time)
      )
      // 同一篇公告解析过就不再重新取正文
      if (
        !force &&
        prev?.patch &&
        prev.patch.docId === c.item.docId &&
        prev.patch.changes.length &&
        prev.patch.releaseAt !== undefined &&
        prev.patch.extras !== undefined &&
        sameIds(prev.patch.hotfixes, hotfixItems)
      ) {
        const result = { ...prev, fetchedAt: Date.now(), stale: false, error: undefined }
        this._disk.tftPatch = result
        this._save()
        return result
      }
      const { html, redirect } = await this._content(c.item.docId)
      const text = htmlToText(html)
      const lines = text.split('\n')
      let changes = parseTftPatchLines(lines)
      if (!changes.length) throw new Error(`${c.version} 云顶公告里没有解析出弈子 / 羁绊改动`)
      const hotfixes: TftHotfixNotes[] = []
      for (const h of hotfixItems.slice(0, 3)) {
        try {
          const r = await this._content(h.item.docId)
          hotfixes.push({
            title: h.item.title,
            date: h.date,
            docId: h.item.docId,
            url: r.redirect ?? TENCENT_NEWS_DETAIL_URL(h.item.docId),
            publishedAt: h.item.time,
            changes: parseTftHotfixLines(htmlToText(r.html).split('\n'))
          })
        } catch (e: any) {
          this._logger.warn(`TFT hotfix ${h.item.title} failed`, e?.message)
        }
      }
      changes = mergeTftHotfixes(changes, hotfixes)
      const patch: TftPatchNotes = {
        version: c.version,
        docId: c.item.docId,
        url: redirect ?? TENCENT_NEWS_DETAIL_URL(c.item.docId),
        publishedAt: c.item.time,
        releaseAt: parsePatchReleaseAt(text, c.item.time),
        changes,
        extras: parseTftPatchExtras(lines),
        hotfixes: hotfixes.map(({ changes: _c, ...h }) => h)
      }
      const result: TftPatchNotesResult = { patch, fetchedAt: Date.now(), stale: false }
      this._disk.tftPatch = result
      this._save()
      this._logger.info(`TFT patch notes ${c.version}: ${changes.length} changes`)
      return result
    } catch (e: any) {
      this._logger.warn('Load TFT patch notes failed', e?.message)
      return prev
        ? { ...prev, stale: true, error: e?.message }
        : { patch: null, fetchedAt: Date.now(), stale: true, error: e?.message ?? '获取失败' }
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
      redirect && /\/act\//.test(redirect)
        ? normalizeUrl(redirect)
        : TENCENT_NEWS_DETAIL_URL(item.docId)
    return {
      docId: item.docId,
      title: item.title,
      url,
      publishedAt: item.time,
      cover: item.cover,
      startAt: period?.startAt ?? null,
      endAt: period?.endAt ?? null,
      summary: summarize(text),
      newsUrl: TENCENT_NEWS_DETAIL_URL(item.docId),
      freebie: detectFreebie(item.title, text)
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
          const act =
            prev?.endAt && prev.freebie !== undefined ? prev : await this._activityOf(item)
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
  /** 微信专用会话：Chromium 网络栈 + 持久 Cookie（验证通过后一直有效） */
  private get _wechatSession() {
    return session.fromPartition('persist:haru-wechat')
  }

  private async _fetchWechatHtml(url: string) {
    const ses = this._wechatSession
    ses.setUserAgent(UA)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT)
    try {
      const res = await ses.fetch(url, { signal: controller.signal, headers: { 'User-Agent': UA } })
      if (!res.ok) throw new Error(`微信返回 ${res.status}`)
      return await res.text()
    } finally {
      clearTimeout(timer)
    }
  }

  private _verifying: Promise<string> | null = null

  /**
   * 用浏览器窗口打开文章，等正文出来后读取页面并关闭窗口。
   * visible=false：后台隐藏窗口，超时就放弃；visible=true：验证窗口，用户完成验证后自动关闭。
   */
  private _loadInWindow(
    url: string,
    visible: boolean,
    timeoutMs: number,
    readyJs = `!!document.getElementById('js_content')`
  ) {
    if (visible && this._verifying) return this._verifying.then(() => this._fetchWechatHtml(url))
    const job = new Promise<string>((resolve, reject) => {
      const win = new BrowserWindow({
        show: visible,
        width: 460,
        height: 760,
        title: '微信要求验证：完成后会自动关闭并继续',
        autoHideMenuBar: true,
        alwaysOnTop: visible,
        webPreferences: {
          partition: 'persist:haru-wechat',
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false
        }
      })
      win.webContents.setUserAgent(UA)
      win.webContents.setAudioMuted(true)
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      let done = false
      const finish = (err: Error | null, html?: string) => {
        if (done) return
        done = true
        clearInterval(poll)
        clearTimeout(timeout)
        if (!win.isDestroyed()) win.destroy()
        err ? reject(err) : resolve(html!)
      }
      const poll = setInterval(async () => {
        if (win.isDestroyed()) return
        try {
          const ready = await win.webContents.executeJavaScript(readyJs)
          if (ready) {
            const html = await win.webContents.executeJavaScript(
              'document.documentElement.outerHTML'
            )
            if (visible) this._logger.info('Wechat verification passed')
            finish(null, String(html))
          }
        } catch {
          // 页面跳转中，下次再看
        }
      }, 700)
      const timeout = setTimeout(() => finish(new Error('微信验证未完成')), timeoutMs)
      win.on('closed', () => finish(new Error('微信验证未完成')))
      win.loadURL(url).catch(() => {})
    })
    if (visible) {
      this._verifying = job.finally(() => {
        this._verifying = null
      })
      return this._verifying
    }
    return job
  }

  /**
   * 读公众号合集（专辑）的文章列表，最新在前。时间窗口内的文章翻页最多 3 页（每页 20 篇，间隔 800ms）。
   * 微信返回验证页时抛 NEED_VERIFY（界面显示「去验证」，用户自己完成，不绕过）。
   */
  async readWechatAlbum(rawUrl: string, maxAgeDays: number): Promise<WechatAlbum> {
    const ref = parseAlbumUrl(rawUrl)
    if (!ref) throw new Error('不是公众号合集链接（mp.weixin.qq.com/mp/appmsgalbum?…album_id=…）')
    const pages: WechatAlbum[] = []
    let begin: { beginMsgid?: string; beginItemidx?: string } = {}
    for (let i = 0; i < 3; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, 800))
      const text = await this._fetchWechatHtml(albumJsonUrl(ref, { count: 20, ...begin }))
      let data: any
      try {
        data = JSON.parse(text)
      } catch {
        if (isWechatBlockedPage(text) || /验证|captcha/i.test(text))
          throw new Error('NEED_VERIFY:微信要求验证')
        throw new Error('微信合集返回的不是 JSON')
      }
      const page = parseAlbumJson(data, ref)
      pages.push(page)
      const last = page.articles[page.articles.length - 1]
      if (!last || !shouldLoadMore(page, maxAgeDays)) break
      begin = { beginMsgid: last.msgid, beginItemidx: last.itemidx }
    }
    const album = mergeAlbumPages(pages)!
    this._logger.info(
      `Wechat album read: ${album.title} (${album.articles.length}/${album.articleCount}, newest ${album.articles[0]?.title ?? '-'})`
    )
    return album
  }

  async importWechatArticle(
    rawUrl: string
  ): Promise<WechatArticle & { images: string[]; failedImages: number }> {
    // 验证页链接（wappoc_appmsgcaptcha?target_url=…）先还原成文章地址
    const url = unwrapWechatUrl(rawUrl) ?? rawUrl
    if (!isWechatArticleUrl(url)) throw new Error('不是公众号文章链接（mp.weixin.qq.com/s/…）')
    let html = await this._fetchWechatHtml(url.trim())
    if (isWechatBlockedPage(html)) {
      // 先在后台隐藏窗口里用完整浏览器打开一次（会跑页面脚本），很多时候这样就过了，用户无感
      this._logger.info(`Wechat blocked, retry in hidden window: ${url}`)
      html = await this._loadInWindow(url.trim(), false, 15000).catch(() => '')
      if (!html || isWechatBlockedPage(html)) {
        // 还是要验证：不弹窗，交给界面显示「去验证」，用户点了才打开验证窗口
        throw new Error('NEED_VERIFY:微信要求验证')
      }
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
