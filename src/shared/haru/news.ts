/**
 * 版本资讯 / 活动：数据来自腾讯国服官网公告（lol.qq.com）。
 *
 * - 公告列表：apps.game.qq.com/cmc/zmMcnTargetContentList（JSON，无 CORS → 只能主进程请求）
 * - 公告正文：zmMcnContentInfo 返回正文，或返回 sRedirectURL 指向 lol.qq.com/gicp/news/*.html（GBK）
 * - 版本公告（「26.24版本更新公告」）里有独立的「海克斯大乱斗」和「装备」段落，用的是国服译名
 * - 活动公告正文里大多写了「活动时间：2026年12月11日——2026年12月31日」
 *
 * 本文件只放纯函数（解析 / 判断），便于单测；网络请求在 main/shards/haru-news。
 */

export const HARU_NEWS_NAMESPACE = 'haru-news-main'

/** target=24 公告，target=23 综合（含「荣誉之路 限时开放」这类只在综合里的活动） */
export const TENCENT_NEWS_TARGETS = [24, 23] as const

export const TENCENT_NEWS_LIST_URL = (target: number, page = 1, num = 30) =>
  `https://apps.game.qq.com/cmc/zmMcnTargetContentList?page=${page}&num=${num}&target=${target}&source=web_pc`

/** 掌盟内容库「官方」频道（含公告、新闻、云顶公告，比官网两个列表更全） */
export const TENCENT_CROSS_OFFICIAL_URL = (limit = 80) =>
  `https://apps.game.qq.com/cmc/cross?serviceId=3&tagids=1291&limit=${limit}&source=glzx&typeids=1`

/** 官网「社区」列表（符文战场、周边等活动获取汇总会发在这里） */
export const TENCENT_NEWS_EXTRA_TARGETS = [28] as const

export const TENCENT_NEWS_CONTENT_URL = (docId: string) =>
  `https://apps.game.qq.com/cmc/zmMcnContentInfo?r0=json&source=web_pc&type=0&docid=${docId}`

export const TENCENT_NEWS_DETAIL_URL = (docId: string) =>
  `https://lol.qq.com/news/detail.shtml?docid=${encodeURIComponent(docId)}`

export const TENCENT_HERO_LIST_URL =
  'https://game.gtimg.cn/images/lol/act/img/js/heroList/hero_list.js'

export interface NewsListItem {
  docId: string
  title: string
  /** 北京时间 "YYYY-MM-DD HH:mm:ss" */
  time: string
  cover: string | null
}

export type PatchTag = '新增' | '增强' | '削弱' | '调整'

export interface PatchEntry {
  name: string
  lines: string[]
  tag: PatchTag | null
  /** 英雄条目解析出的英雄 ID（主进程按腾讯英雄列表匹配） */
  championId?: number
}

export interface PatchGroup {
  title: string
  intro: string[]
  entries: PatchEntry[]
  /** 不属于任何条目的列表（如 BUG 修复） */
  bullets: string[]
}

export interface AramPatchNotes {
  version: string
  docId: string
  url: string
  publishedAt: string
  intro: string[]
  /** 海克斯大乱斗段落，按小标题（英雄 / 强化符文 / 赛季之星 / 系统 / BUG修复）分组 */
  groups: PatchGroup[]
  /** 版本「装备」段落（全模式通用，大乱斗同样生效） */
  items: PatchGroup | null
}

export interface AramPatchNotesResult {
  /** 最新在前，最多两个版本 */
  patches: AramPatchNotes[]
  fetchedAt: number
  /** 网络失败时返回上次缓存 */
  stale: boolean
  error?: string
}

export interface ActivityItem {
  docId: string
  title: string
  url: string
  publishedAt: string
  cover: string | null
  /** ISO 8601（北京时间 +08:00）；正文没写活动时间则为 null */
  startAt: string | null
  endAt: string | null
  /** 正文里截出的一句简介 */
  summary: string
  /** 官网公告原文地址（url 是活动页时，另给公告出处） */
  newsUrl?: string
  /** 白嫖：免费可领的奖励（皮肤、图标、宝箱…）；null = 不是免费活动 */
  freebie?: { rewards: string[] } | null
}

/** 活动来源说明：活动页 / 官网公告，带域名 */
export function activitySource(a: Pick<ActivityItem, 'url'>) {
  let host = ''
  try {
    host = new URL(a.url).hostname
  } catch {
    // 地址异常
  }
  const kind = /\/act\//.test(a.url) ? '官方活动页' : '官网公告'
  return host ? `${kind} · ${host}` : kind
}

/** 只放行腾讯 / 微信自家的页面在系统浏览器打开 */
export function isTrustedExternalUrl(url: string) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && /(^|\.)qq\.com$/.test(u.hostname)
  } catch {
    return false
  }
}

export interface ActivitiesResult {
  items: ActivityItem[]
  fetchedAt: number
  stale: boolean
  error?: string
}

// ---------------------------------------------------------------------------
// 列表

export function parseNewsList(raw: any): NewsListItem[] {
  // 官网列表在 data.result，掌盟内容库在 data.items，字段相同
  const list = raw?.data?.result ?? raw?.data?.items
  if (!Array.isArray(list)) return []
  const out: NewsListItem[] = []
  for (const r of list) {
    const docId = r?.iDocID != null ? String(r.iDocID) : ''
    const title = typeof r?.sTitle === 'string' ? r.sTitle.trim() : ''
    if (!docId || !title) continue
    const coverRaw =
      (Array.isArray(r.sCoverList) && r.sCoverList.find((c: any) => c?.url)?.url) ||
      r.sIMG ||
      r.sIMGNew ||
      ''
    out.push({
      docId,
      title,
      time: String(r.sIdxTime || r.sCreated || ''),
      cover: coverRaw ? normalizeUrl(String(coverRaw)) : null
    })
  }
  return out
}

export function normalizeUrl(url: string) {
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('http://')) return `https://${url.slice(7)}`
  return url
}

export function dedupeNews(items: NewsListItem[]) {
  const seen = new Set<string>()
  return items.filter((i) => (seen.has(i.docId) ? false : (seen.add(i.docId), true)))
}

const PATCH_TITLE = /^(\d+)\.(\d+)\s*版本更新公告$/

/** 英雄联盟（非云顶）的版本公告，按版本号从新到旧 */
export function findPatchNotes(items: NewsListItem[]) {
  const out: { version: string; item: NewsListItem; major: number; minor: number }[] = []
  for (const item of items) {
    const m = PATCH_TITLE.exec(item.title)
    if (!m) continue
    out.push({ version: `${m[1]}.${m[2]}`, item, major: Number(m[1]), minor: Number(m[2]) })
  }
  out.sort((a, b) => b.major - a.major || b.minor - a.minor)
  const seen = new Set<string>()
  return out
    .filter((p) => (seen.has(p.version) ? false : (seen.add(p.version), true)))
    .map(({ version, item }) => ({ version, item }))
}

const ACTIVITY_INCLUDE =
  /活动|限时|开启|开放|召唤|领取|夺宝|兑换|福利|宝箱|通行证|折扣|特惠|返场|回归|庆典|抽奖|赠礼|礼包|商店/
const ACTIVITY_EXCLUDE =
  /版本更新公告|周免|停机|处罚|治理|公示|研究所|下线|预告片|赛事|赛制|开发者日志|圆桌|即将上线|宣传片|纪录片/

// ---------------------------------------------------------------------------
// 白嫖识别：免费可领 + 有实物奖励；付费抽奖、礼包、折扣不算

const FREE_WORDS =
  /免费|白嫖|领取|赠送|送出|免费送|登录(?:即|就)?(?:可|送|领)|签到|完成任务|做任务|任务.{0,6}(?:获得|领取)|开放领取|兑换(?:获得)?|累计.{0,6}(?:获得|领取)/
const PAID_WORDS =
  /(?:购买|售价|付费|充值|点券购买|折扣|特惠|直购|礼包售价|召唤|抽取|开启.{0,4}召唤)/
const REWARD_WORDS: [RegExp, string][] = [
  [/(?:永久)?皮肤(?!碎片)/, '皮肤'],
  [/皮肤碎片/, '皮肤碎片'],
  [/炫彩/, '炫彩'],
  [/小小英雄/, '小小英雄'],
  [/棋盘|竞技场皮肤/, '棋盘'],
  [/图标/, '图标'],
  [/表情/, '表情'],
  [/守卫(?:皮肤|眼)?/, '守卫'],
  [/宝石|星之碎片|星光/, '宝石'],
  [/精粹/, '精粹'],
  [/宝箱|钥匙|海克斯/, '宝箱'],
  [/代币|点券|金币|云顶币/, '代币'],
  [/英雄(?:碎片|永久)/, '英雄']
]

/** 识别免费活动：返回能领的奖励类型，不是白嫖返回 null */
export function detectFreebie(title: string, text: string): { rewards: string[] } | null {
  const all = `${title}\n${text}`
  if (!FREE_WORDS.test(all)) return null
  // 标题是付费类（召唤、特惠、礼包）且正文没明确写「免费」的不算
  if (PAID_WORDS.test(title) && !/免费|白嫖/.test(title)) return null
  const rewards = REWARD_WORDS.filter(([re]) => re.test(all)).map(([, name]) => name)
  if (!rewards.length) return null
  return { rewards: [...new Set(rewards)].slice(0, 4) }
}

export function isActivityTitle(title: string) {
  return ACTIVITY_INCLUDE.test(title) && !ACTIVITY_EXCLUDE.test(title)
}

// ---------------------------------------------------------------------------
// HTML → 文本

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rarr: '→',
  rArr: '⇒',
  larr: '←',
  times: '×',
  middot: '·',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  yen: '¥',
  deg: '°'
}

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(n) ? String.fromCodePoint(n) : all
    }
    return NAMED_ENTITIES[code] ?? NAMED_ENTITIES[code.toLowerCase()] ?? all
  })
}

/** 片段转纯文本：<br> 和块级标签换行，去掉其它标签，解码实体，压缩空白 */
export function htmlToText(fragment: string) {
  const text = decodeEntities(
    fragment
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h\d|blockquote|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
  return text
    .split('\n')
    .map((l) => l.replace(/[\s\u00a0\u2002\u2003\u2009]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

function lines(fragment: string) {
  return htmlToText(fragment).split('\n').filter(Boolean)
}

// ---------------------------------------------------------------------------
// 版本公告正文

/** 取出某个 h3 段落（到下一个 h3 为止）；找不到返回 null */
export function sliceH3Section(html: string, keyword: string): string | null {
  const re = /<h3\b[^>]*>([\s\S]*?)<\/h3>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    if (htmlToText(m[1]).replace(/\s/g, '') === keyword) {
      const start = m.index + m[0].length
      const next = html.slice(start).search(/<h3\b/i)
      return next === -1 ? html.slice(start) : html.slice(start, start + next)
    }
  }
  return null
}

interface Block {
  tag: 'h4' | 'p' | 'ul' | 'blockquote'
  html: string
}

function splitBlocks(fragment: string): Block[] {
  const out: Block[] = []
  const re = /<(h4|p|ul|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(fragment))) {
    out.push({ tag: m[1].toLowerCase() as Block['tag'], html: m[2] })
  }
  return out
}

function cleanName(raw: string): { name: string; tag: PatchTag | null } {
  let name = raw.replace(/[：:]\s*$/, '').trim()
  let tag: PatchTag | null = null
  const m = /^新增\s*/.exec(name)
  if (m) {
    tag = '新增'
    name = name.slice(m[0].length).trim()
  }
  return { name, tag }
}

/** 段落以 <strong> 开头时，取出加粗的名字和后面的行 */
function strongLead(html: string): { name: string; rest: string[] } | null {
  const m = /^\s*(?:&nbsp;|&emsp;|\s)*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/i.exec(html)
  if (!m) return null
  const inner = m[1]
  // 形如 <strong>远射天资<br />&nbsp;</strong>伤害：… —— 名字在第一个 <br> 之前
  const [namePart, ...afterBr] = inner.split(/<br\s*\/?>/i)
  const name = htmlToText(namePart).replace(/\n/g, ' ').trim()
  if (!name) return null
  const rest = lines([afterBr.join('<br />'), m[2]].join('<br />'))
  return { name, rest }
}

/** 解析「海克斯大乱斗」段落：h4 是小标题（英雄 / 强化符文 / …），<strong> 段落是条目 */
export function parseMayhemSection(fragment: string): { intro: string[]; groups: PatchGroup[] } {
  const intro: string[] = []
  const groups: PatchGroup[] = []
  let group: PatchGroup | null = null
  let entry: PatchEntry | null = null

  for (const b of splitBlocks(fragment)) {
    if (b.tag === 'h4') {
      group = { title: htmlToText(b.html).replace(/\n/g, ' '), intro: [], entries: [], bullets: [] }
      groups.push(group)
      entry = null
      continue
    }
    if (!group) {
      intro.push(...lines(b.html))
      continue
    }
    if (b.tag === 'ul') {
      const items = [...b.html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) =>
        htmlToText(x[1]).replace(/\n/g, ' ')
      )
      if (entry) entry.lines.push(...items.filter(Boolean))
      else group.bullets.push(...items.filter(Boolean))
      continue
    }
    if (b.tag === 'p') {
      const lead = strongLead(b.html)
      if (lead) {
        const { name, tag } = cleanName(lead.name)
        entry = { name, lines: lead.rest, tag }
        group.entries.push(entry)
        continue
      }
    }
    // 普通段落 / 引用：接到当前条目，没有条目就算小标题下的说明
    const ls = lines(b.html)
    if (entry) entry.lines.push(...ls)
    else group.intro.push(...ls)
  }

  for (const g of groups) {
    if (g.title === '英雄') {
      for (const e of g.entries) e.tag ??= inferModifierTag(e.lines)
    }
  }

  return { intro, groups }
}

/** 解析「装备」段落：每个 h4 是一件装备，引用是设计师说明，段落是数值 */
export function parseItemsSection(fragment: string): PatchGroup {
  const group: PatchGroup = { title: '装备', intro: [], entries: [], bullets: [] }
  let entry: PatchEntry | null = null
  for (const b of splitBlocks(fragment)) {
    if (b.tag === 'h4') {
      const { name, tag } = cleanName(htmlToText(b.html).replace(/\n/g, ' '))
      entry = { name, lines: [], tag }
      group.entries.push(entry)
      continue
    }
    if (!entry) {
      group.intro.push(...lines(b.html))
      continue
    }
    if (b.tag === 'blockquote') continue // 设计师说明较长，资讯栏只放数值
    if (b.tag === 'ul') {
      entry.lines.push(
        ...[...b.html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) =>
          htmlToText(x[1]).replace(/\n/g, ' ')
        )
      )
      continue
    }
    const lead = strongLead(b.html)
    if (lead) entry.lines.push(...[lead.name, ...lead.rest])
    else entry.lines.push(...lines(b.html))
  }
  for (const e of group.entries) e.tag ??= inferModifierTag(e.lines)
  return group
}

/** 数值越小越好的属性 */
const LOWER_IS_BETTER = /承受伤害|冷却|消耗|所需|层数/

/**
 * 推断增强 / 削弱：只看「属性：a → b」且两边都是单个数字（如大乱斗的承受伤害 110% → 105%）的行。
 * 方向不一致或看不出来时返回「调整」/ null。
 */
export function inferModifierTag(ls: string[]): PatchTag | null {
  let up = 0
  let down = 0
  for (const l of ls) {
    const m = /^([^：:]+)[：:]\s*(-?[\d.]+)\s*(%|秒)?\s*[→⇒]\s*(-?[\d.]+)\s*(%|秒)?\s*$/.exec(l)
    if (!m) continue
    const a = Number(m[2])
    const b = Number(m[4])
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) continue
    const better = LOWER_IS_BETTER.test(m[1]) ? b < a : b > a
    if (better) up++
    else down++
  }
  if (up && !down) return '增强'
  if (down && !up) return '削弱'
  if (up && down) return '调整'
  return null
}

export function parsePatchPage(
  html: string,
  meta: { version: string; docId: string; url: string; publishedAt: string }
): AramPatchNotes | null {
  const mayhem = sliceH3Section(html, '海克斯大乱斗')
  const itemsHtml = sliceH3Section(html, '装备')
  if (!mayhem && !itemsHtml) return null
  const { intro, groups } = mayhem ? parseMayhemSection(mayhem) : { intro: [], groups: [] }
  const items = itemsHtml ? parseItemsSection(itemsHtml) : null
  return {
    ...meta,
    intro,
    groups,
    items: items && items.entries.length ? items : null
  }
}

// ---------------------------------------------------------------------------
// 英雄名 → ID

export interface TencentHero {
  heroId: string
  name: string
  title: string
  alias: string
}

export function parseHeroList(raw: any): TencentHero[] {
  const list = raw?.hero
  return Array.isArray(list) ? list : []
}

/** 公告里写的是英雄名（如「布兰德」，对应腾讯的 title），也可能写称号（name） */
export function attachChampionIds(groups: PatchGroup[], heroes: TencentHero[]) {
  if (!heroes.length) return
  const byName = new Map<string, number>()
  for (const h of heroes) {
    const id = Number(h.heroId)
    if (!Number.isFinite(id)) continue
    if (h.title) byName.set(h.title.trim(), id)
    if (h.name && !byName.has(h.name.trim())) byName.set(h.name.trim(), id)
  }
  for (const g of groups) {
    if (g.title !== '英雄') continue
    for (const e of g.entries) {
      const plain = e.name.split(/\s+/).pop() ?? e.name
      const id = byName.get(e.name) ?? byName.get(plain)
      if (id) e.championId = id
    }
  }
}

// ---------------------------------------------------------------------------
// 活动时间

const DATE_PART = String.raw`(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日?(?:\s*(\d{1,2})\s*[:：]\s*(\d{2}))?`
const RANGE_RE = new RegExp(
  String.raw`(?:活动时间|活动周期|开放时间|上线时间|销售时间|限时时间)\s*[：:]?\s*` +
    DATE_PART +
    String.raw`\s*(?:[-—–~～至到]+|起至)\s*` +
    DATE_PART,
  'g'
)

const pad = (n: number) => String(n).padStart(2, '0')

function toIso(y: number, mo: number, d: number, h: number, mi: number) {
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00+08:00`
}

/**
 * 从正文里找「活动时间：2026年12月11日——2026年12月31日」，取结束最晚的一段。
 * 没写年份时用发布年份；结束早于开始（跨年）时结束年份 +1。没写结束时刻按 23:59。
 */
export function extractActivityPeriod(
  text: string,
  publishedYear: number
): { startAt: string; endAt: string } | null {
  let best: { startAt: string; endAt: string; endMs: number } | null = null
  for (const m of text.matchAll(RANGE_RE)) {
    const sy = m[1] ? Number(m[1]) : publishedYear
    const smo = Number(m[2])
    const sd = Number(m[3])
    const sh = m[4] ? Number(m[4]) : 0
    const smi = m[5] ? Number(m[5]) : 0
    let ey = m[6] ? Number(m[6]) : sy
    const emo = Number(m[7])
    const ed = Number(m[8])
    const eh = m[9] ? Number(m[9]) : 23
    const emi = m[10] ? Number(m[10]) : m[9] ? 0 : 59
    if (!m[6] && (emo < smo || (emo === smo && ed < sd))) ey += 1
    if (smo < 1 || smo > 12 || emo < 1 || emo > 12 || sd < 1 || sd > 31 || ed < 1 || ed > 31)
      continue
    const startAt = toIso(sy, smo, sd, sh, smi)
    const endAt = toIso(ey, emo, ed, eh, emi)
    const endMs = Date.parse(endAt)
    if (!Number.isFinite(endMs)) continue
    if (!best || endMs > best.endMs) best = { startAt, endAt, endMs }
  }
  return best ? { startAt: best.startAt, endAt: best.endAt } : null
}

/** 正文第一句像样的话，作为简介 */
export function summarize(text: string, max = 60) {
  const line =
    text
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length >= 8 && !/^(亲爱的|尊敬的)/.test(l) && !/^活动时间/.test(l)) ?? ''
  return line.length > max ? `${line.slice(0, max)}…` : line
}

/** 活动排序：有截止时间的按截止从近到远，没写的排后面（按发布时间新到旧）；已结束的去掉 */
export function sortActivities(items: ActivityItem[], now: number) {
  // 同一活动重复发公告（如「璀璨臻彩召唤活动上新」每期一篇）：同标题同截止只留最新一篇
  const seen = new Set<string>()
  const unique = [...items]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((i) => {
      const key = `${i.title}|${i.endAt ?? ''}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  return unique
    .filter((i) => !i.endAt || Date.parse(i.endAt) > now)
    .sort((a, b) => {
      if (a.endAt && b.endAt) return Date.parse(a.endAt) - Date.parse(b.endAt)
      if (a.endAt) return -1
      if (b.endAt) return 1
      return b.publishedAt.localeCompare(a.publishedAt)
    })
}

/** 从 HTML 的 meta 里猜编码；lol.qq.com 的新闻页是 GBK */
export function sniffCharset(head: string, url: string) {
  const m = /charset\s*=\s*["']?([\w-]+)/i.exec(head)
  if (m) return m[1].toLowerCase()
  return /lol\.qq\.com\/gicp\//.test(url) ? 'gbk' : 'utf-8'
}
