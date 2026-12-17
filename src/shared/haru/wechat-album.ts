/**
 * 公众号「合集」（专辑 appmsgalbum）：按时间倒序列出一个合集里的文章，用来拿到最新的阵容文章。
 *
 * - 网页：https://mp.weixin.qq.com/mp/appmsgalbum?__biz=<biz>&action=getalbum&album_id=<id>
 * - JSON：同一地址加 &f=json&count=20&is_reverse=1（倒序 = 最新在前），翻页用
 *   begin_msgid / begin_itemidx（上一页最后一篇的 msgid / itemidx）。不需要登录。
 * - 公众号主页（profile_ext / homepage）不登录拿不到（返回验证页或 ret=-2），不做。
 *
 * 纯解析函数放这里（可单测）；下载在主进程 haru-news。
 */

export interface WechatAlbumRef {
  biz: string
  albumId: string
  /** 合集名（文章页里能读到时有） */
  title?: string
}

export interface WechatAlbumArticle {
  title: string
  url: string
  /** 发布时间（ms） */
  createdAt: number | null
  msgid: string
  itemidx: string
}

export interface WechatAlbum {
  biz: string
  albumId: string
  title: string
  nickname: string
  articleCount: number
  /** 最新在前 */
  articles: WechatAlbumArticle[]
  /** 还有更早的（可翻页） */
  hasMore: boolean
}

const ALBUM_HOST = 'mp.weixin.qq.com'

export function isWechatAlbumUrl(url: string) {
  return !!parseAlbumUrl(url)
}

/** 合集地址 → { biz, albumId }；不是合集地址返回 null */
export function parseAlbumUrl(raw: string): WechatAlbumRef | null {
  try {
    const u = new URL(raw.trim().replace(/&amp;/g, '&'))
    if (u.hostname !== ALBUM_HOST || !u.pathname.startsWith('/mp/appmsgalbum')) return null
    const biz = u.searchParams.get('__biz')
    const albumId = u.searchParams.get('album_id')
    if (!biz || !albumId || !/^\d{6,}$/.test(albumId)) return null
    return { biz, albumId }
  } catch {
    return null
  }
}

/** 从粘贴的一段文字里找合集地址 */
export function findWechatAlbumUrl(text: string) {
  for (const m of text.matchAll(/https?:\/\/mp\.weixin\.qq\.com\/mp\/appmsgalbum\?[^\s"'<>，。]*/g)) {
    const ref = parseAlbumUrl(m[0])
    if (ref) return albumPageUrl(ref)
  }
  return null
}

export function albumPageUrl(ref: Pick<WechatAlbumRef, 'biz' | 'albumId'>) {
  return `https://${ALBUM_HOST}/mp/appmsgalbum?__biz=${encodeURIComponent(ref.biz)}&action=getalbum&album_id=${ref.albumId}`
}

/** 合集的唯一键（和文章 key 一样用来区分来源） */
export const albumKey = (ref: Pick<WechatAlbumRef, 'albumId'>) => `album:${ref.albumId}`

export function albumJsonUrl(
  ref: Pick<WechatAlbumRef, 'biz' | 'albumId'>,
  opts: { count?: number; beginMsgid?: string; beginItemidx?: string } = {}
) {
  const p = new URLSearchParams({
    action: 'getalbum',
    __biz: ref.biz,
    album_id: ref.albumId,
    count: String(opts.count ?? 20),
    is_reverse: '1',
    f: 'json'
  })
  if (opts.beginMsgid) p.set('begin_msgid', opts.beginMsgid)
  if (opts.beginItemidx) p.set('begin_itemidx', opts.beginItemidx)
  return `https://${ALBUM_HOST}/mp/appmsgalbum?${p.toString()}`
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\x26/g, '&')
    .replace(/\\\//g, '/')

/** 文章地址统一成 https、去掉 #rd */
export function normalizeArticleUrl(url: string) {
  return decode(url).replace(/^http:\/\//, 'https://').replace(/#.*$/, '')
}

/**
 * 解析 getalbum 的 JSON。ret != 0 或结构不对时抛错；
 * 微信返回验证页（不是 JSON）时由调用方判断（isWechatBlockedPage）。
 */
export function parseAlbumJson(data: any, ref: Pick<WechatAlbumRef, 'biz' | 'albumId'>): WechatAlbum {
  const ret = Number(data?.base_resp?.ret ?? data?.ret ?? -1)
  if (ret !== 0) {
    throw new Error(`微信合集接口返回 ${ret}${data?.base_resp?.errmsg ? `（${data.base_resp.errmsg}）` : ''}`)
  }
  const resp = data?.getalbum_resp ?? {}
  const info = resp.base_info ?? {}
  const rawList = resp.article_list
  // 只有一篇时微信会返回对象而不是数组
  const list: any[] = Array.isArray(rawList) ? rawList : rawList && typeof rawList === 'object' ? [rawList] : []
  const articles = list
    .filter((a) => a?.url)
    .map((a) => {
      const sec = Number(a.create_time)
      return {
        title: decode(String(a.title ?? '')).trim(),
        url: normalizeArticleUrl(String(a.url)),
        createdAt: Number.isFinite(sec) && sec > 0 ? sec * 1000 : null,
        msgid: String(a.msgid ?? ''),
        itemidx: String(a.itemidx ?? '')
      }
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
  return {
    biz: ref.biz,
    albumId: ref.albumId,
    title: decode(String(info.title ?? '')).trim(),
    nickname: decode(String(info.nickname ?? '')).trim(),
    articleCount: Number(info.article_count) || articles.length,
    articles,
    hasMore: String(resp.continue_flag ?? '0') === '1'
  }
}

/** 合并翻页结果（按 url 去重，最新在前） */
export function mergeAlbumPages(pages: WechatAlbum[]): WechatAlbum | null {
  if (!pages.length) return null
  const seen = new Set<string>()
  const articles: WechatAlbumArticle[] = []
  for (const p of pages)
    for (const a of p.articles) {
      if (seen.has(a.url)) continue
      seen.add(a.url)
      articles.push(a)
    }
  articles.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
  return { ...pages[0], articles, hasMore: pages[pages.length - 1].hasMore }
}

/** 翻页要不要继续：本页最旧一篇仍在时间窗口内且还有更多 */
export function shouldLoadMore(page: WechatAlbum, maxAgeDays: number, now = Date.now()) {
  if (!page.hasMore || !page.articles.length) return false
  if (!maxAgeDays) return false // 不限时：只看第一页（最新 20 篇）就够了
  const oldest = page.articles[page.articles.length - 1].createdAt
  return !!oldest && now - oldest <= maxAgeDays * 86400_000
}

/**
 * 文章页里找它所属的合集：
 * - 文章底部「#合集名」标签链接 …/mp/appmsgalbum?__biz=…&album_id=…
 * - 页面脚本 album_info_list / appmsgalbuminfo 里的 album_id、title
 */
export function findArticleAlbums(html: string): WechatAlbumRef[] {
  const out = new Map<string, WechatAlbumRef>()
  const pageBiz =
    /var\s+biz\s*=\s*["']([^"']+)["']/.exec(html)?.[1] ??
    /__biz=([A-Za-z0-9+/=%]+?)(?:&|&amp;|\\x26|")/.exec(html)?.[1] ??
    ''
  const add = (biz: string, albumId: string, title?: string) => {
    if (!/^\d{6,}$/.test(albumId) || albumId === '0' || !biz) return
    const b = decodeURIComponent(decode(biz))
    const old = out.get(albumId)
    out.set(albumId, { biz: b, albumId, title: title?.trim() || old?.title })
  }
  // 链接
  for (const m of html.matchAll(/appmsgalbum\?[^"'<>\s]*/g)) {
    const q = decode(m[0])
    const biz = /__biz=([^&]+)/.exec(q)?.[1]
    const id = /album_id=(\d+)/.exec(q)?.[1]
    if (biz && id) add(biz, id)
  }
  // 脚本数据：album_info_list = [ { album_id: '…', title: '…' }, … ]
  const listBlock = /album_info_list\s*=\s*\[([\s\S]*?)\];/.exec(html)?.[1] ?? ''
  for (const m of listBlock.matchAll(/\{[\s\S]*?\}/g)) {
    const id = /album_id['"]?\s*:\s*['"]?(\d{6,})/.exec(m[0])?.[1]
    const title = /title['"]?\s*:\s*['"]([^'"]*)['"]/.exec(m[0])?.[1]
    if (id) add(pageBiz, id, title && decode(title))
  }
  // appmsgalbuminfo: { album_id: '…', title: '…' }
  for (const m of html.matchAll(/appmsgalbuminfo['"]?\s*:\s*\{([\s\S]{0,800}?)\}/g)) {
    const id = /album_id['"]?\s*:\s*['"]?(\d{6,})/.exec(m[1])?.[1]
    const title = /title['"]?\s*:\s*['"]([^'"]*)['"]/.exec(m[1])?.[1]
    if (id) add(pageBiz, id, title && decode(title))
  }
  return [...out.values()]
}
