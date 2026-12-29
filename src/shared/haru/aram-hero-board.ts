/**
 * 1.6.60：大乱斗「英雄榜」的纯逻辑（渲染层只负责取数和画）。
 * - 行内速览：前 3 个海克斯（带评级）+ 核心三件套，来自掌盟单英雄数据（getHextechAugmentRank）
 * - 名次变化：和上个版本比（OP.GG tier_data.rank_prev_patch，没有时用上个版本的英雄榜算）
 * - 英雄定位标签：客户端游戏数据 ChampionSimple.roles
 * - 我的英雄池：LCU owned-champions-minimal
 * - 我的大乱斗战绩：LCU 本地战绩（ARAM / KIWI）
 * - 选人联动：当前英雄 + 替补席置顶
 * - 国服 / 全球：掌盟版本榜默认，OP.GG 对照，胜率差大标出来
 * - 样本少：登场率低于阈值时胜率打折显示（≈），不进「本版前五」
 */
import type { TencentHextechRank } from '../tencent/hextech-rank'

// ===== 数据来源 =====

export type BoardSource = 'tencent' | 'opgg'

export interface BoardRow {
  id: number
  /** 当前来源下的名次（1 最强） */
  rank: number
  /** 梯队：0 = OP，1..5 */
  tier: number | null
  winRate: number | null
  pickRate: number | null
  /** 另一个来源的胜率（对照用） */
  altWinRate: number | null
  source: BoardSource
}

export interface OpggLikeItem {
  id: number
  average_stats?: {
    rank?: number
    tier?: number
    win_rate?: number
    pick_rate?: number
    tier_data?: { rank_prev_patch?: number | null } | null
  } | null
}

export interface TencentHeroLike {
  championId: number
  rank: number
  winRate: number
  pickRate: number
}

/** 国服名次五等分成梯队：T1 = 前 20%（和出装页头部一致） */
export function tierOfRankShare(rank: number, total: number): number | null {
  if (!total || rank <= 0) return null
  return Math.min(5, Math.max(1, Math.ceil((rank / total) * 5)))
}

/**
 * 合成表格行。preferred = 'tencent' 且国服有数据时用国服，否则用 OP.GG。
 * 只在一边有的英雄也保留（另一边的胜率为 null）。
 */
export function buildBoardRows(
  preferred: BoardSource,
  opgg: OpggLikeItem[] | null | undefined,
  tencent: TencentHeroLike[] | null | undefined
): { source: BoardSource; rows: BoardRow[] } {
  const o = opgg ?? []
  const t = tencent ?? []
  const source: BoardSource =
    preferred === 'tencent' && t.length
      ? 'tencent'
      : o.length
        ? 'opgg'
        : t.length
          ? 'tencent'
          : preferred
  const oById = new Map(o.map((c) => [c.id, c]))
  const tById = new Map(t.map((h) => [h.championId, h]))
  const rows: BoardRow[] = []
  if (source === 'tencent') {
    for (const h of t) {
      rows.push({
        id: h.championId,
        rank: h.rank,
        tier: tierOfRankShare(h.rank, t.length),
        winRate: h.winRate,
        pickRate: h.pickRate,
        altWinRate: oById.get(h.championId)?.average_stats?.win_rate ?? null,
        source
      })
    }
  } else {
    for (const c of o) {
      const s = c.average_stats
      rows.push({
        id: c.id,
        rank: s?.rank || 0,
        tier: typeof s?.tier === 'number' ? s.tier : null,
        winRate: s?.win_rate ?? null,
        pickRate: s?.pick_rate ?? null,
        altWinRate: tById.get(c.id)?.winRate ?? null,
        source
      })
    }
  }
  return { source, rows: rows.sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity)) }
}

/** 两边胜率差（百分点）超过阈值时标出来；默认 3 个百分点 */
export function winRateGap(a: number | null, b: number | null, threshold = 0.03): number | null {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) return null
  const d = a - b
  return Math.abs(d) >= threshold ? d : null
}

// ===== 名次变化 =====

export type RankChange = { kind: 'up' | 'down' | 'same'; n: number } | { kind: 'new' } | null

export function rankChange(current: number, previous: number | null | undefined): RankChange {
  if (!current) return null
  if (previous === undefined) return null
  if (previous === null || previous <= 0) return { kind: 'new' }
  const d = previous - current
  return d > 0 ? { kind: 'up', n: d } : d < 0 ? { kind: 'down', n: -d } : { kind: 'same', n: 0 }
}

/**
 * 上个版本的名次表。
 * 优先用当前榜里自带的 rank_prev_patch；整榜都没有时用上个版本的英雄榜（prevList）。
 * 返回 null 表示没有可比数据（界面不显示变化）；表里没有的英雄算 NEW。
 */
export function previousRankMap(
  current: OpggLikeItem[] | null | undefined,
  prevList?: OpggLikeItem[] | null
): Map<number, number> | null {
  const cur = current ?? []
  const fromField = cur.filter(
    (c) => typeof c.average_stats?.tier_data?.rank_prev_patch === 'number'
  )
  if (fromField.length >= Math.max(5, cur.length * 0.5)) {
    const m = new Map<number, number>()
    for (const c of fromField) {
      const r = c.average_stats!.tier_data!.rank_prev_patch!
      if (r > 0) m.set(c.id, r)
    }
    return m
  }
  if (prevList && prevList.length) {
    const m = new Map<number, number>()
    for (const c of prevList) if (c.average_stats?.rank) m.set(c.id, c.average_stats.rank)
    return m.size ? m : null
  }
  return null
}

/** 版本列表（新的在前）里当前版本的上一个版本 */
export function previousVersionOf(
  versions: string[],
  current: string | null | undefined
): string | null {
  if (!current) return null
  const i = versions.indexOf(current)
  return i >= 0 && i + 1 < versions.length ? versions[i + 1] : null
}

// ===== 英雄定位 =====

export const CLASS_TAGS = [
  { key: 'mage', label: '法师' },
  { key: 'tank', label: '坦克' },
  { key: 'marksman', label: '射手' },
  { key: 'fighter', label: '战士' },
  { key: 'assassin', label: '刺客' },
  { key: 'support', label: '辅助' }
] as const

export type ClassTagKey = (typeof CLASS_TAGS)[number]['key']

/** 客户端 roles（如 ['fighter','tank']）→ 中文标签，按客户端顺序，最多 2 个 */
export function championClassTags(
  roles: string[] | null | undefined,
  max = 2
): { key: ClassTagKey; label: string }[] {
  const out: { key: ClassTagKey; label: string }[] = []
  for (const r of roles ?? []) {
    const t = CLASS_TAGS.find((c) => c.key === String(r).toLowerCase())
    if (t && !out.some((o) => o.key === t.key)) out.push({ key: t.key, label: t.label })
    if (out.length >= max) break
  }
  return out
}

export function matchesClass(roles: string[] | null | undefined, key: ClassTagKey | null): boolean {
  if (!key) return true
  return (roles ?? []).some((r) => String(r).toLowerCase() === key)
}

// ===== 我的英雄池 =====

export interface OwnedChampionLike {
  id: number
  freeToPlay?: boolean
  ownership?: { owned?: boolean; rental?: { rented?: boolean } | null } | null
}

/** 能用的英雄：已拥有 / 租用 / 周免 */
export function ownedChampionIds(list: OwnedChampionLike[] | null | undefined): Set<number> {
  const s = new Set<number>()
  for (const c of list ?? []) {
    if (!c || !(c.id > 0)) continue
    if (c.ownership?.owned || c.ownership?.rental?.rented || c.freeToPlay) s.add(c.id)
  }
  return s
}

// ===== 我的大乱斗战绩 =====

export const ARAM_GAME_MODES = new Set(['ARAM', 'KIWI'])

export interface MatchLike {
  gameId: number
  gameMode: string
  gameDuration: number
  participantIdentities?: { participantId: number; player?: { puuid?: string } }[]
  participants?: { participantId: number; championId: number; stats?: { win?: boolean } }[]
}

export interface MyChampRecord {
  games: number
  wins: number
}

/** 本地战绩 → 每个英雄的大乱斗局数 / 胜场（去重；5 分钟内的重开局不算） */
export function summarizeMyAramRecord(
  games: MatchLike[] | null | undefined,
  puuid: string | null | undefined
): Map<number, MyChampRecord> {
  const out = new Map<number, MyChampRecord>()
  const seen = new Set<number>()
  for (const g of games ?? []) {
    if (!g || seen.has(g.gameId) || !ARAM_GAME_MODES.has(g.gameMode) || g.gameDuration < 300)
      continue
    seen.add(g.gameId)
    const pid = puuid
      ? g.participantIdentities?.find((p) => p.player?.puuid === puuid)?.participantId
      : undefined
    const me =
      (pid !== undefined ? g.participants?.find((p) => p.participantId === pid) : undefined) ??
      (g.participants?.length === 1 ? g.participants[0] : undefined)
    if (!me || !(me.championId > 0)) continue
    const r = out.get(me.championId) ?? { games: 0, wins: 0 }
    r.games += 1
    if (me.stats?.win) r.wins += 1
    out.set(me.championId, r)
  }
  return out
}

// ===== 选人联动 =====

/** 当前英雄 + 替补席（去重、去掉 0）；当前英雄排第一 */
export function champSelectPins(
  current: number | null | undefined,
  bench: { championId: number }[] | null | undefined
): number[] {
  const out: number[] = []
  if (current && current > 0) out.push(current)
  for (const b of bench ?? [])
    if (b?.championId > 0 && !out.includes(b.championId)) out.push(b.championId)
  return out
}

/** 置顶：pins 里的英雄按 pins 顺序排在最前，其余保持原顺序 */
export function pinRows<T extends { id: number }>(rows: T[], pins: number[]): T[] {
  if (!pins.length) return rows
  const order = new Map(pins.map((id, i) => [id, i]))
  const top = rows
    .filter((r) => order.has(r.id))
    .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  return [...top, ...rows.filter((r) => !order.has(r.id))]
}

// ===== 样本少 =====

/**
 * 登场率低于阈值算样本少。阈值 = max(floor, 全榜登场率中位数 × ratio)：
 * 两个来源的登场率口径不同，按中位数的比例判断比写死一个数稳。
 */
export function lowSampleThreshold(
  pickRates: (number | null | undefined)[],
  ratio = 0.3,
  floor = 0.002
): number {
  const xs = pickRates
    .filter((x): x is number => typeof x === 'number' && x > 0)
    .sort((a, b) => a - b)
  if (!xs.length) return floor
  const mid =
    xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2
  return Math.max(floor, mid * ratio)
}

export function isLowSample(pickRate: number | null | undefined, threshold: number): boolean {
  return typeof pickRate === 'number' && pickRate < threshold
}

/** 本版前五：去掉样本少的，按名次取前 n 个 */
export function topPicks<T extends { rank: number; pickRate: number | null }>(
  rows: T[],
  threshold: number,
  n = 5
): T[] {
  return rows
    .filter((r) => r.rank > 0 && !isLowSample(r.pickRate, threshold))
    .toSorted((a, b) => a.rank - b.rank)
    .slice(0, n)
}

/**
 * 1.6.86：冷门黑马：登场率不高（低于中位数、但样本够）里胜率最高的 n 个。
 * 首页「英雄调整」没缓存时用它填满面板。
 */
export function darkHorses<T extends { winRate: number | null; pickRate: number | null }>(
  rows: T[],
  threshold: number,
  n = 8
): T[] {
  const picks = rows
    .map((r) => r.pickRate)
    .filter((x): x is number => typeof x === 'number' && x > 0)
    .sort((a, b) => a - b)
  if (!picks.length) return []
  const mid = picks[Math.floor((picks.length - 1) / 2)]
  return rows
    .filter(
      (r) =>
        typeof r.winRate === 'number' &&
        typeof r.pickRate === 'number' &&
        !isLowSample(r.pickRate, threshold) &&
        r.pickRate <= mid
    )
    .toSorted((a, b) => (b.winRate ?? 0) - (a.winRate ?? 0))
    .slice(0, n)
}

// ===== 行内速览 =====

export const TIER_LETTERS = ['S', 'A', 'B', 'C', 'D'] as const

export interface QuickView {
  augments: { id: number; tier: string }[]
  items: number[]
}

/** 掌盟单英雄数据 → 前 3 个海克斯（已按评级排好）+ 核心三件套（没有核心套时取最常见的非鞋单件） */
export function quickViewOf(
  data: TencentHextechRank | null | undefined,
  isBoots: (id: number) => boolean = () => false
): QuickView | null {
  if (!data) return null
  const augments = (data.augments ?? [])
    .filter((a) => a.tier < TIER_LETTERS.length)
    .slice(0, 3)
    .map((a) => ({ id: a.id, tier: TIER_LETTERS[a.tier] }))
  const core = data.build?.cores?.[0]?.ids ?? []
  const items = core.length
    ? core.slice(0, 3)
    : (data.build?.items ?? [])
        .filter((i) => !isBoots(i.id))
        .slice(0, 3)
        .map((i) => i.id)
  if (!augments.length && !items.length) return null
  return { augments, items }
}
