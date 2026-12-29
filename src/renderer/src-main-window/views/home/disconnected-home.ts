/**
 * 1.6.39 未连接默认页（设计稿 A）：什么时候显示、两张客户端卡片的状态文字、离线入口的摘要。
 * 全是纯函数，方便单测。
 */

/** 默认页盖住的路由：指挥台（1.6.82 起默认页归在它下面）和两个世界（大乱斗 / 云顶）。「我的」「资讯活动」不盖 */
export const HOME_ROUTE_NAMES = new Set(['aram', 'tft', 'root', 'hub'])

export interface HomeGateInput {
  /** 英雄联盟客户端已连接 */
  lcuConnected: boolean
  /** 云顶独立客户端开着（进程或日志） */
  tftActive: boolean
  /** 云顶状态至少问过一次主进程（启动瞬间还不知道时先不盖，免得闪一下） */
  tftKnown: boolean
  routeName: string | null | undefined
  /** 用户这次已经主动去看离线内容（点了离线入口或顶栏世界） */
  browsingOffline: boolean
}

export function shouldShowDisconnectedHome(i: HomeGateInput) {
  if (i.lcuConnected || i.tftActive) return false
  if (!i.tftKnown) return false
  if (i.browsingOffline) return false
  return HOME_ROUTE_NAMES.has(String(i.routeName ?? ''))
}

/**
 * 「看离线内容」的标记什么时候清掉：任一客户端连上过、之后两个都断开（关掉游戏）时，
 * 回到默认页等下一次打开游戏。
 */
export function nextBrowsingOffline(
  browsing: boolean,
  anyConnected: boolean,
  wasConnected: boolean
): boolean {
  if (wasConnected && !anyConnected) return false
  return browsing
}

export type ClientTone = 'ok' | 'warn' | 'scan'

export interface ClientCardState {
  tone: ClientTone
  /** 卡片右侧状态 */
  text: string
  /** 右侧宝石上的探针标签（短） */
  short: string
  /** 是否显示扫描动画条 */
  scanning: boolean
}

export function lcuCardState(i: {
  connected: boolean
  connecting: boolean
  /** 主进程扫到的英雄联盟客户端进程数 */
  launched: number
}): ClientCardState {
  // 1.6.60 文案：「未运行 · 扫描中」太像报错，换成待命语气
  if (i.connected)
    return { tone: 'ok', text: '已就绪 · 峡谷连通', short: '已就绪', scanning: false }
  if (i.connecting)
    return { tone: 'warn', text: '已发现 · 握手中', short: '握手中', scanning: true }
  if (i.launched > 0)
    return { tone: 'warn', text: '已发现 · 等待登录', short: '等待登录', scanning: true }
  return { tone: 'scan', text: '待命 · 等候召唤师', short: '待命', scanning: true }
}

export function tftCardState(
  st: { clientActive?: boolean; processRunning?: boolean } | null,
  known: boolean
): ClientCardState {
  if (!known) return { tone: 'scan', text: '感应中', short: '感应中', scanning: true }
  if (st?.clientActive)
    return { tone: 'ok', text: '已就绪 · 棋盘连通', short: '已就绪', scanning: false }
  if (st?.processRunning)
    return { tone: 'warn', text: '已发现 · 识别中', short: '识别中', scanning: true }
  return { tone: 'scan', text: '待命 · 等候开弈', short: '待命', scanning: true }
}

const QUALITY_ORDER: Record<string, number> = { SS: 0, S: 1, A: 2, B: 3, C: 4 }
const qualityRank = (q: string) => QUALITY_ORDER[q] ?? (q.startsWith('S') ? 1 : 9)

/**
 * 离线入口「云顶阵容排行」：S 级（含 SS）几套、主 C 头像（按评级排前面的阵容依次取核心棋子，去重）。
 */
export function lineupSummary(
  lineups: {
    quality: string
    coreHeroIds: string[]
    heroes: { heroId: string; equipment: string[] }[]
  }[],
  maxHeroes = 4
) {
  const sCount = lineups.filter((l) => l.quality.startsWith('S')).length
  const sorted = lineups
    .map((l, i) => ({ l, i }))
    .sort((a, b) => qualityRank(a.l.quality) - qualityRank(b.l.quality) || a.i - b.i)
  const heroIds: string[] = []
  for (const { l } of sorted) {
    if (heroIds.length >= maxHeroes) break
    // 核心棋子；没写核心时取带装备最多的
    const carry =
      l.coreHeroIds.find((id) => !heroIds.includes(id)) ??
      [...l.heroes]
        .sort((a, b) => b.equipment.length - a.equipment.length)
        .find((h) => !heroIds.includes(h.heroId))?.heroId
    if (carry) heroIds.push(carry)
  }
  return { total: lineups.length, sCount, heroIds }
}

/** 时间戳 → 「今天 11:22」「昨天 09:05」「12-14 18:30」 */
export function dayTime(ms: number | null | undefined, now = new Date()) {
  if (!ms) return ''
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const same = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  if (same(d, now)) return `今天 ${hm}`
  if (same(d, new Date(now.getTime() - 86400000))) return `昨天 ${hm}`
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`
}

/** 腾讯大乱斗胜率榜 statDate（20261216）→ 12-16 */
export function shortStatDate(d: string | null | undefined) {
  if (!d) return ''
  return /^\d{8}$/.test(d) ? `${d.slice(4, 6)}-${d.slice(6, 8)}` : d
}

/** 版本资讯卡片：两边改动数相加；某边没拿到就只算拿到的那边，两边都没有时返回 null */
export function newsSummary(
  tft: { version: string; count: number } | null,
  aram: { version: string; count: number } | null
) {
  const parts: string[] = []
  if (tft) parts.push(`云顶 ${tft.version}`)
  if (aram) parts.push(`大乱斗 ${aram.version}`)
  if (!parts.length) return null
  return { label: `${parts.join(' · ')} 改动`, total: (tft?.count ?? 0) + (aram?.count ?? 0) }
}

/** 1.6.82 新首页：大乱斗榜梯队（0 = OP）→ 六边形里的字母 */
export function homeTierLetter(tier: number | null | undefined) {
  if (tier === null || tier === undefined) return '-'
  if (tier <= 1) return 'S'
  if (tier === 2) return 'A'
  if (tier === 3) return 'B'
  return 'C'
}

/** 1.6.82 新首页「大乱斗 · 英雄调整」：最新版本公告里带英雄 ID 的条目，去重，最多 max 个 */
export function homeChampionChanges(
  patch: {
    groups: {
      title: string
      entries: { championId?: number; tag: string | null; lines: string[] }[]
    }[]
  } | null,
  max = 8
) {
  const out: { id: number; tag: string; line: string }[] = []
  const seen = new Set<number>()
  for (const g of patch?.groups ?? []) {
    for (const e of g.entries) {
      const id = e.championId
      if (!id || seen.has(id)) continue
      seen.add(id)
      out.push({ id, tag: e.tag ?? '调整', line: e.lines[0] ?? '' })
      if (out.length >= max) return out
    }
  }
  return out
}
