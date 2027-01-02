/**
 * 1.6.109：指挥台按对局内容切换 —— 云顶模式（近五局 + 国服头部阵容）/ 大乱斗模式（原样）。
 * 这里只放纯函数：模式判断、名次色、羁绊档位、时间文字、队列名、近五局 / 阵容的展示数据整理、本机缓存。
 * 不扫描对手、不读内存：战绩只读自己的客户端本地接口，阵容只用已有的国服缓存。
 */
import { type TftHistoryGame, tftKey } from '../tft/match-history'

export type HubMode = 'tft' | 'aram'

export interface HubModeInput {
  /** 云顶独立客户端开着（日志 / 进程，和顶栏「进入云顶自动切过去」同一个判断） */
  tftClientActive?: boolean
  /** TFT*.exe 在运行 */
  tftProcessRunning?: boolean
  /** 英雄联盟客户端阶段（None / Lobby / ChampSelect / InProgress…；没连上为 null） */
  lcuPhase?: string | null
  /** 英雄联盟客户端当前房间 / 对局的 gameMode（TFT、ARAM、KIWI…） */
  lcuGameMode?: string | null
  /** 上次用的模式（指挥台存的 haru-hub-last-mode，如 'tft'、'aram'、'kiwi'） */
  lastMode?: string | null
  /** 1.6.110：云顶最近一次「变活跃」的时间（进程启动 / 客户端打开 / 云顶大厅状态变化；ms，0 = 启动时就这样） */
  tftAt?: number
  /** 1.6.110：英雄联盟客户端最近一次进入大乱斗房间的时间（ms，0 = 启动时就这样） */
  aramLobbyAt?: number
}

const ARAM_LIKE = /^(ARAM|KIWI)$/i

/** 1.6.110：英雄联盟这边「已经投入」大乱斗的阶段（在排 / 确认 / 选人 / 对局 / 结算），这时大乱斗优先 */
const LCU_COMMITTED = new Set([
  'Matchmaking',
  'CheckedIntoTournament',
  'ReadyCheck',
  'ChampSelect',
  'GameStart',
  'InProgress',
  'Reconnect',
  'WaitingForStats',
  'PreEndOfGame',
  'EndOfGame'
])

/**
 * 指挥台显示哪套内容：
 * 1. 英雄联盟客户端正在排 / 选人 / 对局 / 结算大乱斗 → 大乱斗（人就在大乱斗里，不被后台开着的云顶抢走）；
 * 2. 1.6.110：英雄联盟只是停在大乱斗房间（Lobby）、云顶也开着 → 谁后变活跃听谁的
 *    （用户 01-02：大乱斗房间挂着、打开云顶，指挥台没切过去）；
 * 3. 云顶客户端 / 进程开着 → 云顶（和「云顶世界自动切换 = 云顶进程在跑」同一条规则）；
 * 4. 英雄联盟客户端当前房间 / 对局是云顶 → 云顶；
 * 5. 都没有：上次用的模式是云顶 → 云顶；其余 → 大乱斗。
 */
export function hubModeOf(i: HubModeInput): HubMode {
  const phase = i.lcuPhase ?? null
  const live = !!phase && phase !== 'None'
  const gm = live ? String(i.lcuGameMode ?? '') : ''
  const tftOn = !!(i.tftClientActive || i.tftProcessRunning)
  if (gm && ARAM_LIKE.test(gm)) {
    if (!tftOn || LCU_COMMITTED.has(phase!)) return 'aram'
    // 只是房间：云顶比这个大乱斗房间更晚变活跃 → 云顶
    return (i.tftAt ?? 0) > (i.aramLobbyAt ?? 0) ? 'tft' : 'aram'
  }
  if (tftOn) return 'tft'
  if (gm.toUpperCase() === 'TFT') return 'tft'
  if (!gm && String(i.lastMode ?? '').toLowerCase() === 'tft') return 'tft'
  return 'aram'
}

/** 1.6.110：「谁后变活跃」要的观察值 */
export interface HubModeObs {
  /** 云顶进程在跑 / 客户端开着 */
  tftOn: boolean
  /** 云顶日志里的大厅状态 */
  tftLobbyState: string | null
  lcuPhase: string | null
  lcuGameMode: string | null
}
export interface HubModeStamps {
  tftAt: number
  aramLobbyAt: number
  prev: HubModeObs | null
}
export const EMPTY_HUB_MODE_STAMPS: HubModeStamps = { tftAt: 0, aramLobbyAt: 0, prev: null }

const inAramLobby = (o: HubModeObs) =>
  o.lcuPhase === 'Lobby' && ARAM_LIKE.test(String(o.lcuGameMode ?? ''))

/**
 * 1.6.110：记下云顶 / 大乱斗房间各自最近一次「变活跃」的时间。第一次观察（刚启动）不算变化，
 * 两边都是 0 → 和以前一样大乱斗房间优先；之后：
 * - 云顶：进程 / 客户端 没开 → 开，或开着时大厅状态变了（进小队、排队、对局…）；
 * - 大乱斗：英雄联盟进入大乱斗房间（从别的阶段 / 别的模式进来）。
 */
export function trackHubModeStamps(s: HubModeStamps, o: HubModeObs, now: number): HubModeStamps {
  const p = s.prev
  if (!p) return { ...s, prev: o }
  let { tftAt, aramLobbyAt } = s
  if (o.tftOn && (!p.tftOn || (o.tftLobbyState && o.tftLobbyState !== p.tftLobbyState))) tftAt = now
  if (inAramLobby(o) && !inAramLobby(p)) aramLobbyAt = now
  return { tftAt, aramLobbyAt, prev: o }
}

/** 名次底色：第一金、第二银、三四铜、五到八灰 */
export type PlacementTone = 'gold' | 'silver' | 'bronze' | 'grey'
export function placementTone(p: number): PlacementTone {
  if (p === 1) return 'gold'
  if (p === 2) return 'silver'
  if (p === 3 || p === 4) return 'bronze'
  return 'grey'
}

/**
 * 羁绊档位 → 1 铜 2 银 3 金 4 彩。腾讯资料的羁绊只有人数档（2/4/6…），按「第几档 / 共几档」换算；
 * 只有一档的（独特羁绊）算金。
 */
export function traitStyleOf(active: number, steps: number[]): number {
  const s = [...new Set(steps.filter((n) => n > 0))].sort((a, b) => a - b)
  const i = s.indexOf(active)
  if (active <= 0 || i < 0) return 0
  const n = s.length
  if (n === 1) return 3
  if (n === 2) return i === 0 ? 1 : 3
  if (n === 3) return i + 1
  return Math.min(4, 1 + Math.round((i * 3) / (n - 1)))
}

/** 「刚刚 / 12 分钟前 / 3 小时前 / 2 天前 / 12-28」 */
export function timeAgo(at: number, now: number): string {
  if (!at) return ''
  const d = Math.max(0, now - at)
  const m = Math.floor(d / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时前`
  const day = Math.floor(h / 24)
  if (day < 7) return `${day} 天前`
  const t = new Date(at)
  return `${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

const QUEUE_NAMES: Record<number, string> = {
  1090: '匹配',
  1100: '排位',
  1130: '狂暴',
  1160: '双人作战',
  1110: '教学',
  1210: '极速'
}
const GAME_TYPE_NAMES: Record<string, string> = {
  standard: '匹配',
  pairs: '双人作战',
  turbo: '狂暴',
  tutorial: '教学'
}
/** 「排位 · S16」；认不出的队列只写赛季 */
export function tftQueueLabel(queueId: number, gameType: string, setNumber: number): string {
  const q = QUEUE_NAMES[queueId] ?? GAME_TYPE_NAMES[String(gameType).toLowerCase()] ?? '云顶'
  return setNumber ? `${q} · S${setNumber}` : q
}

// ---------------------------------------------------------------- 展示数据

export interface HubTftIconRef {
  name: string
  icon: string
}
export interface HubTftUnit extends HubTftIconRef {
  star: number
  /** 装备图（最多 3 件） */
  items: string[]
  cost: number
}
export interface HubTftTrait extends HubTftIconRef {
  /** 1 铜 2 银 3 金 4 彩 */
  style: number
  units: number
}
export interface HubTftGameRow {
  id: string
  place: number
  tone: PlacementTone
  ago: string
  queue: string
  level: number
  traits: HubTftTrait[]
  units: HubTftUnit[]
}
export interface HubTftLineupRow {
  id: string
  rank: number
  tier: string
  name: string
  /** 主 C */
  carry: HubTftUnit | null
  units: HubTftUnit[]
  traits: HubTftTrait[]
  /** 均名 4.12 · 前四 58% */
  stat: string
}

export interface HubTftLookups {
  /** tftKey(heroId) → 棋子 */
  chessByKey: Map<string, { name: string; image: string; cost: number }>
  /** tftKey(traitKey) → 羁绊 */
  traitByKey: Map<string, { name: string; image: string }>
  /** tftKey(装备英文名) → 装备 */
  equipByKey: Map<string, { name: string; image: string }>
}

/** 一局里最值得看的几个棋子：星级高、装备多、费用高的在前 */
export function pickCoreUnits<
  T extends { star: number; items: unknown[]; rarity?: number; cost?: number }
>(units: T[], n = 4): T[] {
  return units
    .map((u, i) => ({ u, i }))
    .sort(
      (a, b) =>
        b.u.items.length - a.u.items.length ||
        b.u.star - a.u.star ||
        (b.u.rarity ?? b.u.cost ?? 0) - (a.u.rarity ?? a.u.cost ?? 0) ||
        a.i - b.i
    )
    .slice(0, n)
    .map((x) => x.u)
}

export function buildHubTftGames(
  games: TftHistoryGame[],
  lk: HubTftLookups,
  now: number,
  n = 5
): HubTftGameRow[] {
  return games.slice(0, n).map((g) => ({
    id: g.matchId || String(g.at),
    place: g.placement,
    tone: placementTone(g.placement),
    ago: timeAgo(g.at, now),
    queue: tftQueueLabel(g.queueId, g.gameType, g.setNumber),
    level: g.level,
    traits: g.traits.slice(0, 4).map((t) => {
      const d = lk.traitByKey.get(t.key)
      return {
        name: d?.name ?? t.name.replace(/^.*_/, ''),
        icon: d?.image ?? '',
        style: t.style,
        units: t.units
      }
    }),
    units: pickCoreUnits(g.units, 4).map((u) => {
      const c = lk.chessByKey.get(u.key)
      return {
        name: c?.name ?? u.characterId.replace(/^.*_/, ''),
        icon: c?.image ?? '',
        star: u.star,
        cost: c?.cost ?? u.rarity,
        items: u.items
          .slice(0, 3)
          .map((it) => lk.equipByKey.get(tftKey(it))?.image ?? '')
          .filter(Boolean)
      }
    })
  }))
}

/** 近 N 局摘要：均名、前四、吃鸡（只算 1–8 名的普通对局） */
export function hubTftSummary(games: TftHistoryGame[]) {
  const v = games.filter((g) => g.placement >= 1 && g.placement <= 8)
  const n = v.length
  return {
    n,
    avg: n ? (v.reduce((s, g) => s + g.placement, 0) / n).toFixed(1) : '-',
    top4: v.filter((g) => g.placement <= 4).length,
    first: v.filter((g) => g.placement === 1).length
  }
}

// ---------------------------------------------------------------- 本机缓存

export const HUB_TFT_CACHE_KEY = 'haru-hub-tft-history-v1'

export interface HubTftCache {
  puuid: string
  at: number
  games: TftHistoryGame[]
}

/** 缓存只留最近 20 局、只留展示要的字段 */
export function packHubTftCache(puuid: string, games: TftHistoryGame[], at: number): string {
  const slim = games.slice(0, 20).map((g) => ({
    ...g,
    units: g.units.map((u) => ({ ...u, items: u.items.slice(0, 3) }))
  }))
  return JSON.stringify({ puuid, at, games: slim } satisfies HubTftCache)
}

export function readHubTftCache(raw: string | null | undefined): HubTftCache | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    if (!v || typeof v.puuid !== 'string' || !Array.isArray(v.games)) return null
    return { puuid: v.puuid, at: Number(v.at) || 0, games: v.games }
  } catch {
    return null
  }
}

/**
 * 什么时候重读战绩（不轮询）：进入云顶模式、换号、一局打完（英雄联盟客户端结算 / 云顶客户端离开对局）。
 * 返回 true 表示该读了。
 */
export function tftGameJustEnded(prevPhase: string | null, phase: string | null): boolean {
  const inGame = (p: string | null) => !!p && /^(InProgress|GameStart|Reconnect|InGame)$/i.test(p)
  if (phase && /^(EndOfGame|PreEndOfGame)$/i.test(phase) && phase !== prevPhase) return true
  return inGame(prevPhase) && !inGame(phase)
}

// ---------------------------------------------------------------- 国服头部阵容

/** 和 MetaTftLineup 对得上的最小结构（不直接依赖渲染进程的类型） */
export interface HubMetaLineupLike {
  id: string
  name: string
  heroes: { heroId: string; star: number; equipment: string[] }[]
  coreHeroIds: string[]
  meta: {
    tier: string
    rank: number
    carryHeroId: string
    stats: { avgRank: number; top4: number }
  }
}

export interface HubLineupLookups {
  chessById: Map<
    string,
    { name: string; image: string; cost: number; raceIds: string[]; jobIds: string[] }
  >
  /** 装备 id / 英文名 → 装备 */
  equipById: Map<string, { name: string; image: string }>
  traits: {
    id: string
    traitKey?: string
    name: string
    image: string
    levels: { count: number }[]
  }[]
}

/** 阵容的激活羁绊（按人数），带档位色 */
export function lineupTraitRows(
  heroIds: string[],
  lk: Pick<HubLineupLookups, 'chessById' | 'traits'>,
  max = 5
): HubTftTrait[] {
  const counts = new Map<string, number>()
  for (const id of new Set(heroIds)) {
    const c = lk.chessById.get(id)
    if (!c) continue
    for (const t of new Set([...c.raceIds, ...c.jobIds])) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  const byId = new Map<string, HubLineupLookups['traits'][number]>()
  for (const t of lk.traits) {
    if (t.id) byId.set(t.id, t)
    if (t.traitKey) byId.set(t.traitKey, t)
  }
  const out: HubTftTrait[] = []
  for (const [id, count] of counts) {
    const t = byId.get(id)
    if (!t) continue
    const steps = t.levels.map((l) => l.count).filter((n) => n > 0)
    const active =
      [...steps]
        .sort((a, b) => a - b)
        .filter((n) => n <= count)
        .pop() ?? 0
    const style = traitStyleOf(active, steps)
    if (style > 0) out.push({ name: t.name, icon: t.image, style, units: count })
  }
  // 人数多的在前（独特羁绊只有一个人，排后面）
  return out.sort((a, b) => b.units - a.units || b.style - a.style).slice(0, max)
}

export function buildHubTftLineups(
  list: HubMetaLineupLike[],
  lk: HubLineupLookups,
  n = 5
): HubTftLineupRow[] {
  const unit = (heroId: string, star: number, equipment: string[]): HubTftUnit | null => {
    const c = lk.chessById.get(heroId)
    if (!c) return null
    return {
      name: c.name,
      icon: c.image,
      cost: c.cost,
      star,
      items: equipment
        .slice(0, 3)
        .map((e) => lk.equipById.get(e)?.image ?? '')
        .filter(Boolean)
    }
  }
  return list.slice(0, n).map((l) => {
    const heroOf = (id: string) => l.heroes.find((h) => h.heroId === id)
    const carryH = heroOf(l.meta.carryHeroId)
    const carry = unit(l.meta.carryHeroId, carryH?.star ?? 2, carryH?.equipment ?? [])
    // 主 C → 核心 → 其余（高费在前），最多 8 个
    const order = [
      l.meta.carryHeroId,
      ...l.coreHeroIds,
      ...[...l.heroes]
        .sort(
          (a, b) =>
            (lk.chessById.get(b.heroId)?.cost ?? 0) - (lk.chessById.get(a.heroId)?.cost ?? 0)
        )
        .map((h) => h.heroId)
    ]
    const units: HubTftUnit[] = []
    for (const id of new Set(order)) {
      if (units.length >= 8) break
      const h = heroOf(id)
      const u = unit(id, h?.star ?? 1, h?.equipment ?? [])
      if (u) units.push(u)
    }
    const s = l.meta.stats
    return {
      id: l.id,
      rank: l.meta.rank,
      tier: l.meta.tier,
      name: l.name,
      carry,
      units,
      traits: lineupTraitRows(
        l.heroes.map((h) => h.heroId),
        lk,
        5
      ),
      stat: s.avgRank ? `均名 ${s.avgRank.toFixed(2)} · 前四 ${Math.round(s.top4 * 100)}%` : ''
    }
  })
}
