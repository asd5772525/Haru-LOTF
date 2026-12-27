/**
 * 公众号阵容文章导入：从 mp.weixin.qq.com 文章里取标题、作者、阵容码和正文图片。
 * 纯解析函数放这里（可单测）；下载在主进程 haru-news。
 */
import { decodeEntities, htmlToText } from './news'
import { type WechatAlbumRef, findArticleAlbums } from './wechat-album'

export interface WechatArticle {
  url: string
  title: string
  author: string
  /** 云顶阵容码（02…TFTSetXX），没找到为空 */
  code: string
  /** 金铲铲阵容码（文章里「铲」后面那串），没找到为空 */
  mobileCode: string
  /** 正文图片地址（已转为原图 /0 尺寸），按文章顺序 */
  imageUrls: string[]
  /** 正文纯文本（截断），用于展示说明 */
  text: string
  /** 正文里链接到的其它公众号文章（汇总文章：每个链接是一套阵容） */
  links: string[]
  /** 每个链接的文字（汇总文章里通常是阵容短名，如「爵士天使」），和 links 一一对应 */
  linkLabels: string[]
  /** 每个链接所在的档位（汇总文章里「云顶S级」「A+级」或分隔图隔开的第 N 档），和 links 一一对应 */
  linkTiers: string[]
  /** 文章发布时间（ms）；读不到为 null */
  publishedAt: number | null
  /** 文章所属的公众号合集（专辑）；用来把固定文章来源升级成合集，自动拿最新文章 */
  albums?: WechatAlbumRef[]
}

/** 汇总文章里一档阵容 */
export interface WechatTierGroup {
  label: string
  /** 是不是 S 级（文字写明 S 级；全靠分隔图分档时，第一档算 S 级） */
  top: boolean
  items: { url: string; label: string }[]
}

export function isWechatArticleUrl(url: string) {
  try {
    const u = new URL(url.trim())
    return (
      u.protocol === 'https:' && u.hostname === 'mp.weixin.qq.com' && u.pathname.startsWith('/s')
    )
  } catch {
    return false
  }
}

/**
 * 微信验证页 / 跳转页（如 /mp/wappoc_appmsgcaptcha?...&target_url=文章地址）还原成文章地址；
 * 本来就是文章地址的原样返回，认不出的返回 null
 */
export function unwrapWechatUrl(url: string): string | null {
  const raw = url.trim()
  if (isWechatArticleUrl(raw)) return raw
  try {
    const u = new URL(raw)
    if (u.hostname !== 'mp.weixin.qq.com') return null
    const target = u.searchParams.get('target_url') ?? u.searchParams.get('url')
    if (!target) return null
    const t = new URL(target, 'https://mp.weixin.qq.com')
    t.protocol = 'https:'
    // 去掉跳转页带的一次性参数，只留文章本身的
    for (const k of ['token', 'lang', 'poc_token']) t.searchParams.delete(k)
    const out = t.toString()
    return isWechatArticleUrl(out) ? out : null
  } catch {
    return null
  }
}

/** 从粘贴的一段文字里找出第一条公众号文章链接（也认验证页链接，自动还原成文章地址） */
export function findWechatUrl(text: string) {
  for (const m of text.matchAll(/https?:\/\/mp\.weixin\.qq\.com\/[^\s"'<>，。]*/g)) {
    const url = unwrapWechatUrl(m[0])
    if (url) return url
  }
  return null
}

function jsString(html: string, name: string) {
  const m =
    new RegExp(`var ${name} = '([\\s\\S]*?)'(?:\\.html\\(\\w*\\))?;`).exec(html) ??
    new RegExp(`var ${name} = htmlDecode\\("([\\s\\S]*?)"\\);`).exec(html) ??
    new RegExp(`var ${name} = "([\\s\\S]*?)";`).exec(html)
  return m
    ? decodeEntities(
        m[1].replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
      ).trim()
    : ''
}

function contentSection(html: string) {
  const i = html.indexOf('id="js_content"')
  if (i === -1) return ''
  const end = html.indexOf('var first_sceen__time', i)
  return html.slice(i, end === -1 ? i + 200000 : end)
}

/** 图片地址换成原图尺寸（…/640?… → …/0?…），去掉 &amp; */
export function originalImageUrl(src: string) {
  const s = decodeEntities(src)
  return s.replace(/\/(\d+)\?(.*)$/, (_, _size, q) => `/0?${q}`).replace(/\/(\d+)$/, '/0')
}

/** 文章发布时间：页面脚本里的 ct / create_time（秒）或 createTime 文本（北京时间） */
export function wechatPublishTime(html: string): number | null {
  const sec =
    /var\s+ct\s*=\s*["'](\d{10})["']/.exec(html)?.[1] ??
    /\bcreate_time\s*[:=]\s*["']?(\d{10})\b/.exec(html)?.[1] ??
    /"publish_time"\s*:\s*(\d{10})\b/.exec(html)?.[1]
  if (sec) return Number(sec) * 1000
  const m = /createTime\s*=\s*['"](\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?['"]/.exec(html)
  if (m) {
    const t = Date.parse(`${m[1]}T${m[2] ?? '00:00'}:00+08:00`)
    return Number.isFinite(t) ? t : null
  }
  return null
}

export function parseWechatArticle(html: string, url: string): WechatArticle {
  const section = contentSection(html)
  const title =
    jsString(html, 'msg_title') ||
    decodeEntities(/<meta property="og:title" content="([^"]*)"/.exec(html)?.[1] ?? '').trim()
  const author = jsString(html, 'nickname')
  const publishedAt = wechatPublishTime(html)

  const imageUrls: string[] = []
  for (const m of section.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0]
    const src = /data-src="([^"]+)"/.exec(tag)?.[1]
    if (!src || !/^https:\/\/mmbiz\.qpic\.cn\//.test(src)) continue
    const w = Number(/data-w="(\d+)"/.exec(tag)?.[1] ?? 0)
    if (w && w < 300) continue // 小图标、分隔线
    if (/data-type="gif"/.test(tag)) continue
    const full = originalImageUrl(src)
    if (!imageUrls.includes(full)) imageUrls.push(full)
  }
  if (!imageUrls.length) {
    const cover = jsString(html, 'msg_cdn_url')
    if (cover && /^https:\/\/mmbiz\.qpic\.cn\//.test(cover)) imageUrls.push(originalImageUrl(cover))
  }

  const text = htmlToText(section.replace(/^[^>]*>/, ''))
  // v2 阵容码固定 02 + 30 位十六进制；前面紧挨着的数字/字母不算进去
  const code =
    (/02[0-9a-f]{30}TFTSet\d+(?:_Act\d+)?/i.exec(text) ??
      /01[0-9a-f]{20}TFTSet\d+(?:_Act\d+)?/i.exec(text))?.[0] ?? ''

  let mobileCode = ''
  const shovel = text.search(/铲/)
  const tail = shovel === -1 ? text : text.slice(shovel)
  for (const m of tail.matchAll(/[A-Za-z0-9+/]{24,}={0,2}/g)) {
    if (/TFTSet/i.test(m[0]) || code.includes(m[0])) continue
    mobileCode = m[0]
    break
  }

  const links: string[] = []
  const linkLabels: string[] = []
  const linkTiers: string[] = []
  const seenSn = new Set<string>()
  // 按顺序走一遍正文：文字标题（云顶S级：/ A+级）和细长分隔图（图里写着 S级、A级）都会开始新的一档
  let tier = ''
  let banners = 0
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|(<img\b[^>]*>)|<[^>]+>|([^<]+)/gi
  for (const m of section.matchAll(re)) {
    if (m[3]) {
      const ratio = Number(/data-ratio="([\d.]+)"/.exec(m[3])?.[1] ?? 1)
      const w = Number(/data-w="(\d+)"/.exec(m[3])?.[1] ?? 0)
      if (ratio > 0 && ratio < 0.15 && w >= 600) tier = `第${++banners}档`
      continue
    }
    if (m[4] !== undefined) {
      const t = decodeEntities(m[4]).trim()
      const h = TIER_HEADING.exec(t)
      if (h && t.length <= 24) tier = `${h[1].toUpperCase()}级`
      else if (/^[\u4e00-\u9fa5]{2,8}[：:]$/.test(t)) tier = t.slice(0, -1) // 「专属强化：」这类小标题
      continue
    }
    if (!m[1]) continue
    const href = decodeEntities(m[1])
      .replace(/#.*$/, '')
      .replace(/^http:/, 'https:')
    if (!/^https:\/\/mp\.weixin\.qq\.com\/s[/?]/.test(href)) continue
    const key = wechatArticleKey(href)
    if (seenSn.has(key) || href === url) continue
    seenSn.add(key)
    links.push(href)
    linkLabels.push(htmlToText(m[2]).replace(/\s+/g, ' ').trim().slice(0, 30))
    linkTiers.push(tier)
  }

  return {
    url,
    links,
    linkLabels,
    linkTiers,
    publishedAt,
    title,
    author,
    code,
    mobileCode,
    imageUrls,
    text: text.slice(0, 2000),
    albums: findArticleAlbums(html)
  }
}

/** 「云顶S级：」「A+级」「T0」这类分档标题 */
const TIER_HEADING = /^(?:云顶|金铲铲)?\s*([SAB][+\-]?|T[0-3])\s*级?\s*[:：（(]?/i

/** 汇总文章按档位分组；只有分隔图没有文字时第一档当 S 级 */
export function wechatTierGroups(a: Pick<WechatArticle, 'links' | 'linkLabels' | 'linkTiers'>) {
  const groups: WechatTierGroup[] = []
  a.links.forEach((url, i) => {
    const label = a.linkTiers?.[i] || '未分档'
    let g = groups[groups.length - 1]
    if (!g || g.label !== label) groups.push((g = { label, top: false, items: [] }))
    g.items.push({ url, label: a.linkLabels[i] ?? '' })
  })
  const named = groups.filter((g) => /^S级$/.test(g.label))
  if (named.length) named.forEach((g) => (g.top = true))
  else if (groups.length > 1 && !groups.some((g) => /级$/.test(g.label))) groups[0].top = true
  return groups
}

/** 微信拦截（访问频繁 / 环境异常验证）返回的页面 */
export function isWechatBlockedPage(html: string) {
  return (
    !/id="js_content"/.test(html) &&
    /环境异常|captcha|访问过于频繁|未知错误|失效的验证页面|暂无权限|secitptpage\/verify/.test(html)
  )
}

/** 文章的唯一键：长链接用 sn，短链接用 /s/ 后面那段 */
export function wechatArticleKey(url: string) {
  return (
    /[?&]sn=([0-9a-f]+)/.exec(url)?.[1] ??
    /mp\.weixin\.qq\.com\/s\/([A-Za-z0-9_-]+)/.exec(url)?.[1] ??
    url
  )
}
