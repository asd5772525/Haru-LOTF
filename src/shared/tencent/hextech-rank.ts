import { pickFieldPayload } from './field-payload'
/**
 * 掌上英雄联盟（mlol.qt.qq.com）海克斯大乱斗：单英雄强化符文排行
 * 返回结构：data._fieldValues.<任意key> = JSON 字符串，其中 augment_json_irank 形如
 *   `255:<名次>|<英雄>|<符文ID>|255|<选取率0-1>|<S|A|B|C>#...`（全部稀有度混排，按评级排序）
 * 该接口无 CORS 头，只能在主进程请求。
 */

export const TENCENT_HEXTECH_RANK_URL = (championId: number) =>
  `https://mlol.qt.qq.com/go/battle_info/odp_proxy/fuwen_hero_rank?championid=${championId}`

export const TIER_ORDER = ['S', 'A', 'B', 'C', 'D'] as const

/** 1.6.45：解析结果的版本（磁盘缓存里旧版本没有品质 / 加点，联网时重新取） */
export const HEXTECH_PARSE_VERSION = 3

export type TencentAugmentRarity = 'kPrismatic' | 'kGold' | 'kSilver'
const RARITIES: readonly string[] = ['kPrismatic', 'kGold', 'kSilver']

export interface TencentAugmentRankItem {
  id: number
  /** 0=S 1=A 2=B 3=C 4=D，与 OP.GG 的 tier 数值含义一致 */
  tier: number
  /** 选取率 0..1 */
  pickRate: number
  rank: number
  /** 1.6.45：品质（来自 augment_json 的分段）；旧缓存 / 接口没给时为 null，由调用方按游戏数据补 */
  rarity: TencentAugmentRarity | null
  /** 1.6.57：掌盟版本数据（hex_hero_augment_performance）——胜率 0..1、相对英雄平均的提升、局数；没有时缺省 */
  winRate?: number
  lift?: number
  games?: number
}

/** 1.6.45：技能加点（skill_json）：主升顺序 + 最常见的 15 级加点 */
export interface TencentSkillOrder {
  /** 主升顺序，如 ['Q','E','W'] */
  main: string[]
  pickRate: number
  winRate: number
  /** 1–15 级每级点的技能（Q/W/E/R），没有数据为空 */
  levels: string[]
}

/** 海克斯大乱斗国服出装（掌盟同一接口返回） */
export interface TencentAramBuild {
  /** 鞋子：选取率、胜率 0..1 */
  shoes: { id: number; pickRate: number; winRate: number }[]
  /** 核心三件套 */
  cores: { ids: number[]; pickRate: number; winRate: number }[]
  /** 常见单件装备 */
  items: { id: number; pickRate: number; winRate: number }[]
  /** 完整六神装 */
  full: { ids: number[]; pickRate: number; winRate: number }[]
  /** 1.6.45：技能加点（按出场排序） */
  skills?: TencentSkillOrder[]
}

export interface TencentHextechRank {
  championId: number
  statDate: string | null
  augments: TencentAugmentRankItem[]
  build?: TencentAramBuild
  /** 接口失败时返回的本地缓存 */
  stale?: boolean
  /** 解析版本，见 HEXTECH_PARSE_VERSION */
  v?: number
  /** 1.6.57：胜率等版本数据来自哪个版本（如 16.24） */
  patch?: string
}

/**
 * 1.6.57：把掌盟版本数据（胜率 / 提升 / 局数 / 评级）并进日榜结果。
 * 日榜有的强化补上胜率；日榜评级未知时用版本评级；日榜没有的强化按版本评级排在后面。
 * 日榜整个拿不到时，直接用版本数据（选取率为 0）。
 */
export function mergeHexAugments(
  base: TencentHextechRank | null,
  hex: { statDate: string | null; augments: import('./hex-station').HexHeroAugment[] } | null,
  championId: number,
  patch?: string
): TencentHextechRank | null {
  if (!hex || !hex.augments.length) return base
  const tierOf = (g: string) => {
    const i = TIER_ORDER.indexOf(g as any)
    return i === -1 ? TIER_ORDER.length : i
  }
  const byId = new Map(hex.augments.map((a) => [a.id, a]))
  const out: TencentAugmentRankItem[] = (base?.augments ?? []).map((a) => {
    const h = byId.get(a.id)
    if (!h) return a
    return {
      ...a,
      tier: a.tier >= TIER_ORDER.length ? tierOf(h.grade) : a.tier,
      rarity: a.rarity ?? h.rarity,
      winRate: h.winRate,
      lift: h.lift,
      games: h.games
    }
  })
  const seen = new Set(out.map((a) => a.id))
  for (const h of hex.augments) {
    if (seen.has(h.id)) continue
    seen.add(h.id)
    out.push({
      id: h.id,
      rank: out.length + 1,
      tier: tierOf(h.grade),
      pickRate: 0,
      rarity: h.rarity,
      winRate: h.winRate,
      lift: h.lift,
      games: h.games
    })
  }
  out.sort((a, b) => a.tier - b.tier || a.rank - b.rank)
  return {
    championId,
    statDate: base?.statDate ?? hex.statDate,
    augments: out,
    build: base?.build,
    v: HEXTECH_PARSE_VERSION,
    patch
  }
}

/** 按字段名找含 augment_json_irank 的那一段，找不到才退回第一个 */
function parseFieldPayload(raw: any): Record<string, any> | null {
  return pickFieldPayload(raw, 'augment_json_irank')
}

export function parseTencentHextechRank(raw: any, championId: number): TencentHextechRank | null {
  if (raw?.code !== undefined && raw.code !== 0) return null
  const payload = parseFieldPayload(raw)
  if (!payload) return null

  const list = String(payload.augment_json_irank ?? '')
  // 优先 255（全部稀有度），没有的话把各稀有度段拼起来
  const segments = list.split('&')
  const all =
    segments.find((s) => s.startsWith('255:'))?.slice(4) ??
    segments
      .map((s) => s.slice(s.indexOf(':') + 1))
      .filter(Boolean)
      .join('#')

  // augment_json：按品质分段（kGold:…&kPrismatic:…），行 = 名次|英雄|符文ID|品质|选取率
  const rarityOf = new Map<number, { rarity: TencentAugmentRarity; pickRate: number }>()
  for (const seg of String(payload.augment_json ?? '').split('&')) {
    const key = seg.slice(0, seg.indexOf(':'))
    if (!RARITIES.includes(key)) continue
    for (const row of seg.slice(key.length + 1).split('#')) {
      const f = row.split('|')
      const id = Number(f[2])
      if (f.length < 5 || !Number.isFinite(id) || id <= 0 || rarityOf.has(id)) continue
      rarityOf.set(id, { rarity: key as TencentAugmentRarity, pickRate: Number(f[4]) || 0 })
    }
  }
  // augment_json_irank 自己按品质分段时（不是 255），段名就是品质
  const segRarity = new Map<number, TencentAugmentRarity>()
  for (const seg of segments) {
    const key = seg.slice(0, seg.indexOf(':'))
    if (!RARITIES.includes(key)) continue
    for (const row of seg.slice(key.length + 1).split('#')) {
      const id = Number(row.split('|')[2])
      if (Number.isFinite(id) && id > 0) segRarity.set(id, key as TencentAugmentRarity)
    }
  }

  const seen = new Set<number>()
  const augments: TencentAugmentRankItem[] = []
  for (const row of all.split('#')) {
    const f = row.split('|')
    if (f.length < 6) continue
    const rank = Number(f[0])
    const id = Number(f[2])
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue
    seen.add(id)
    const tierIndex = TIER_ORDER.indexOf(f[5].trim().toUpperCase() as any)
    augments.push({
      id,
      rank: Number.isFinite(rank) ? rank : augments.length + 1,
      pickRate: Number(f[4]) || 0,
      tier: tierIndex === -1 ? TIER_ORDER.length : tierIndex,
      rarity: rarityOf.get(id)?.rarity ?? segRarity.get(id) ?? null
    })
  }
  // augment_json 里有、评级表里没有的：评级未知，排在最后
  for (const [id, r] of rarityOf) {
    if (seen.has(id)) continue
    seen.add(id)
    augments.push({ id, rank: augments.length + 1, pickRate: r.pickRate, tier: TIER_ORDER.length, rarity: r.rarity })
  }

  augments.sort((a, b) => a.tier - b.tier || a.rank - b.rank)

  return {
    championId,
    statDate: payload.dtstatdate ? String(payload.dtstatdate) : null,
    augments,
    build: parseTencentAramBuild(payload),
    v: HEXTECH_PARSE_VERSION
  }
}

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 万分比（5287）或小数（0.5287）统一成 0..1 */
const ratio = (v: unknown) => {
  const n = num(v)
  return n > 1 ? n / 10000 : n
}

const ids = (s: string, sep: string | RegExp) =>
  s
    .split(sep)
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x) && x > 0)

function parseRankedJson<T>(raw: unknown, pick: (row: any) => T | null): T[] {
  if (typeof raw !== 'string' || !raw) return []
  try {
    const obj = JSON.parse(raw)
    return Object.keys(obj)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => pick(obj[k]))
      .filter((x): x is T => x !== null)
  } catch {
    return []
  }
}

/** 解析掌盟接口里的出装字段（itemshoes / itemcore_json / itemone_json / itemover_rec），字段缺失时为空 */
export function parseTencentAramBuild(payload: Record<string, unknown>): TencentAramBuild {
  const shoes = String(payload.itemshoes ?? '')
    .split('#')
    .map((row) => row.split('$'))
    .filter((f) => f.length >= 3 && num(f[0]) > 0)
    .map((f) => ({ id: num(f[0]), pickRate: ratio(f[1]), winRate: ratio(f[2]) }))
    .sort((a, b) => b.pickRate - a.pickRate)

  const cores = parseRankedJson(payload.itemcore_json, (r) => {
    const list = ids(String(r?.itemcore ?? ''), '&')
    return list.length ? { ids: list, pickRate: ratio(r.showrate), winRate: ratio(r.winrate) } : null
  })

  const items = parseRankedJson(payload.itemone_json, (r) => {
    const id = num(r?.itemone)
    return id > 0 ? { id, pickRate: ratio(r.showrate), winRate: ratio(r.winrate) } : null
  })

  const full = String(payload.itemover_rec ?? '')
    .split(';')
    .map((row) => row.split('_'))
    .filter((f) => f.length >= 4)
    .map((f) => ({ ids: ids(f[1], ','), pickRate: ratio(f[2]), winRate: ratio(f[3]) }))
    .filter((r) => r.ids.length)

  return { shoes, cores, items, full, skills: parseTencentSkills(payload.skill_json) }
}

const SKILL_KEY = ['', 'Q', 'W', 'E', 'R']

/** skill_json：{"1":{"qwe":"1&3&2","qwe_s":"3720","qwe_w":"5215","sks":{"1":{"sk":"1&2&3&…"}}}} */
export function parseTencentSkills(raw: unknown): TencentSkillOrder[] {
  return parseRankedJson(raw, (r) => {
    const main = String(r?.qwe ?? '')
      .split('&')
      .map((x) => SKILL_KEY[Number(x)] ?? '')
      .filter((x) => x && x !== 'R')
    if (!main.length) return null
    const sks = r?.sks && typeof r.sks === 'object' ? r.sks : {}
    const first = Object.keys(sks).sort((a, b) => Number(a) - Number(b))[0]
    const levels = first
      ? String(sks[first]?.sk ?? '')
          .split('&')
          .map((x) => SKILL_KEY[Number(x)] ?? '')
          .filter(Boolean)
          .slice(0, 18)
      : []
    return { main, pickRate: ratio(r.qwe_s), winRate: ratio(r.qwe_w), levels }
  })
}

/** 主进程 shard 的 IPC 命名空间（与 main/shards/tencent-data 保持一致） */
export const TENCENT_DATA_NAMESPACE = 'tencent-data-main'
