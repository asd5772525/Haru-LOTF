/**
 * 1.6.42 高分段推荐阵容：掌盟「胜率阵容」统计（国服排位，按段位、按版本）→ 打分分档。
 * 次选 MetaTFT（外服 Master+）。只用赛后聚合统计（阵容 / 棋子 / 装备 / 站位 / 等级分布），
 * 不读取、不保存、不显示任何强化符文数据（掌盟响应里的 augment_data 在解析时直接丢弃）。
 *
 * 这个文件是纯函数：主进程负责请求和缓存，渲染进程负责结合棋子表拼名字、生成小窗用的结构。
 */

import { pickFieldPayload } from '../tencent/field-payload'

export const ZM_PROXY_URL = 'https://mlol.qt.qq.com/go/exploit/proxy'
export const METATFT_COMPS_DATA_URL = 'https://api-hc.metatft.com/tft-comps-api/comps_data?queue=1100'
export const METATFT_COMPS_STATS_URL =
  'https://api-hc.metatft.com/tft-comps-api/comps_stats?queue=1100&patch=current&days=3&rank=CHALLENGER,GRANDMASTER,MASTER&permit_filter_adjustment=true'
export const TENCENT_VERSION_CONFIG_URL =
  'https://game.gtimg.cn/images/lol/tfth5lib/v1/versionconfig.json'

/** 掌盟段位分组：0 大师以上、1 钻石以上、255 全部 */
export type ZmTierPart = '0' | '1' | '255'
export const ZM_TIER_LABEL: Record<ZmTierPart, string> = {
  '0': '大师以上',
  '1': '钻石以上',
  '255': '全部段位'
}

/** 掌盟请求体（主进程 POST，渲染进程不能直连：CORS 只放行 lol.qq.com） */
export function zmBody(alias: string, params: Record<string, string>) {
  return { req_alias: alias, is_return_source: 0, version_id: 'v1', req_params: params }
}

/**
 * 按字段名取掌盟响应里的数据对象（1.6.42 代码审查 3）：exploit/proxy 直接放在 data 里；
 * 若哪天换成 odp_proxy 的 _fieldValues（字段名会变、可能多个），找含期望键的那一段，找不到才退回第一个。
 */
export function zmDataWith(raw: any, expectedKey: string): Record<string, any> | null {
  if (!raw || Number(raw.result ?? raw.code ?? 0) !== 0) return null
  const d = raw.data
  if (!d || typeof d !== 'object') return null
  if (expectedKey in d) return d
  if (d._fieldValues) return pickFieldPayload(raw, expectedKey)
  return d
}

export const zmGroupListParams = (tier: ZmTierPart, timeType: 'v' | 'd') => ({
  queue_id: '1100',
  tier_part: tier,
  time_type: timeType
})

// ---------------------------------------------------------------- 打分

/** 贝叶斯收缩：样本少的阵容向均值（4.5 名 / 50% 前四 / 12.5% 吃鸡）靠拢 */
export const SHRINK_K = 300
export const MIN_GAMES: Record<ZmTierPart, number> = { '0': 100, '1': 300, '255': 300 }
/** 大师以上合计少于这么多场就退到钻石以上 */
export const MIN_TOTAL_GAMES = 3000

export interface MetaStats {
  games: number
  avgRank: number
  top4: number
  top1: number
  /** 出场率（0–1），没有为 0 */
  useRate: number
}

export function shrunk(s: MetaStats, k = SHRINK_K) {
  const n = Math.max(0, s.games)
  return {
    avg: (n * s.avgRank + k * 4.5) / (n + k),
    top4: (n * s.top4 + k * 0.5) / (n + k),
    top1: (n * s.top1 + k * 0.125) / (n + k)
  }
}

export function metaScore(s: MetaStats, k = SHRINK_K) {
  const x = shrunk(s, k)
  return 0.5 * (4.5 - x.avg) + 0.3 * 2 * (x.top4 - 0.5) + 0.2 * 4 * (x.top1 - 0.125)
}

export type MetaTier = 'S' | 'A' | 'B' | 'C'

/** 按分数排序后分档：前 15% S，到 40% A，到 70% B，其余 C；同分出场率高的在前 */
export function assignTiers<T extends { score: number; stats: MetaStats }>(list: T[]) {
  const sorted = [...list].sort(
    (a, b) => b.score - a.score || b.stats.useRate - a.stats.useRate || b.stats.games - a.stats.games
  )
  const n = sorted.length
  return sorted.map((x, i) => {
    const q = n <= 1 ? 0 : i / n
    const tier: MetaTier = q < 0.15 || i === 0 ? 'S' : q < 0.4 ? 'A' : q < 0.7 ? 'B' : 'C'
    return { ...x, tier, rank: i + 1 }
  })
}

// ---------------------------------------------------------------- 掌盟 tft_lineup_group_list

export interface MetaTraitRef {
  id: string
  num: number
}

export interface MetaLineupBase {
  /** 稳定键：主C + 主羁绊（同一套阵容 d / v 两份数据靠它对上） */
  key: string
  source: 'zm' | 'metatft'
  /** 主C 棋子：掌盟是 chessId，MetaTFT 是 heroId（DA_Vayne19） */
  carry: string
  /** 主羁绊（按人数降序）。掌盟是 raceId/jobId，MetaTFT 是 characterid */
  traits: MetaTraitRef[]
  minorTraits: MetaTraitRef[]
  /** 代表性阵容（出场最多的变体）的棋子：掌盟 chessId / MetaTFT heroId */
  units: string[]
  carryItems: string[]
  assist: string | null
  assistItems: string[]
  stats: MetaStats
  /** 组内变体数 */
  variants: number
  /** MetaTFT 的「lvl 6」之类，掌盟没有 */
  levelling?: string
}

export interface MetaLineup extends MetaLineupBase {
  score: number
  tier: MetaTier
  rank: number
  trend: 'up' | 'down' | 'flat' | null
  /** 当天（d）分数 − 版本（v）分数 */
  trendDelta: number | null
  /** 掌盟详情请求参数 */
  detailParams?: Record<string, string>
}

export interface MetaLineupsResult {
  source: 'zm' | 'metatft'
  sourceLabel: string
  tierPart: ZmTierPart | 'master+'
  tierLabel: string
  /** 统计日期 YYYY-MM-DD（掌盟 dtstatdate；MetaTFT 取 updated 的北京日期） */
  statDate: string
  /** 版本统计周期（掌盟 period，如 16.24） */
  period: string
  /** 样本场数（各阵容出场相加） */
  sample: number
  fetchedAt: number
  lineups: MetaLineup[]
  /** 趋势来自哪天 */
  trendDate?: string
  /** 版本键（版本 / 赛季变化时整体清缓存） */
  versionKey?: string
  /** 刷新失败，正在用的是缓存 */
  fromCache?: boolean
  error?: string
}

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const traitList = (list: unknown): MetaTraitRef[] =>
  Array.isArray(list)
    ? list
        .map((t: any) => ({ id: String(t?.trait_id ?? ''), num: num(t?.chess_num) }))
        .filter((t) => t.id && t.num > 0)
        .sort((a, b) => b.num - a.num)
    : []

export const zmGroupKey = (carry: string, traits: MetaTraitRef[]) =>
  `${carry}|${traits.map((t) => `${t.id}x${t.num}`).join(';')}`

export const fmtStatDate = (d: string) =>
  /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d

export interface ZmGroupData {
  statDate: string
  period: string
  groups: MetaLineupBase[]
  totalGames: number
}

/** 解析 tft_lineup_group_list：每个主羁绊组合合并各变体（按场次加权），代表阵容取出场最多的变体 */
export function parseZmGroupList(raw: any): ZmGroupData | null {
  const data = zmDataWith(raw, 'main_traits_data')
  if (!data) return null
  const groups: MetaLineupBase[] = []
  let totalGames = 0
  for (const g of Array.isArray(data.main_traits_data) ? data.main_traits_data : []) {
    const info = g?.info
    const variants: any[] = Array.isArray(info?.list) ? info.list : []
    if (!variants.length) continue
    const traits = traitList(g.main_trait_list)
    const carry = String(info.main_c_chess_id ?? '')
    if (!carry) continue
    let games = 0
    let avgSum = 0
    let t4Sum = 0
    let t1Sum = 0
    let useRate = 0
    for (const v of variants) {
      const n = num(v.use_num)
      games += n
      avgSum += n * num(v.avg_rank)
      t4Sum += n * num(v.top_4_rate)
      t1Sum += n * num(v.top_1_rate)
      useRate += num(v.use_rate)
    }
    if (games <= 0) continue
    totalGames += games
    const rep = variants.reduce((a, b) => (num(b.use_num) > num(a.use_num) ? b : a))
    const units = (Array.isArray(rep.lineup) ? rep.lineup : []).map(String)
    const assist = Array.isArray(rep.assist_chess) && rep.assist_chess.length ? String(rep.assist_chess[0]) : null
    groups.push({
      key: zmGroupKey(carry, traits),
      source: 'zm',
      carry,
      traits,
      minorTraits: traitList(rep.sub_trait_list),
      units,
      carryItems: (Array.isArray(rep.main_c_chess_equip) ? rep.main_c_chess_equip : []).map(String),
      assist,
      assistItems: (Array.isArray(rep.assist_chess_equip) ? rep.assist_chess_equip : []).map(String),
      stats: {
        games,
        avgRank: avgSum / games,
        top4: t4Sum / games,
        top1: t1Sum / games,
        useRate
      },
      variants: variants.length
      // 注意：rune_id_group 等强化字段一律不读
    })
  }
  return {
    statDate: fmtStatDate(String(data.dtstatdate ?? '')),
    period: String(data.period ?? ''),
    groups,
    totalGames
  }
}

/** 掌盟详情 / 站位请求参数（与 lol.qq.com 相同） */
export function zmDetailParams(g: MetaLineupBase, tier: ZmTierPart): Record<string, string> {
  const t = (list: MetaTraitRef[]) => list.map((x) => `${x.id},${x.num}`).join(';')
  return {
    champion_content_id: g.units.join(','),
    main_traits_id: t(g.traits),
    mc_champion_id: g.carry,
    minor_traits_id: t(g.minorTraits),
    queue_id: '1100',
    tier_part: tier,
    time_type: 'v'
  }
}

/**
 * 版本数据（v）打分分档，当天数据（d）算趋势。
 * minGames 以下的阵容不进榜。
 */
export function rankMetaLineups(
  version: MetaLineupBase[],
  daily: MetaLineupBase[] | null,
  opts: { minGames: number; tier?: ZmTierPart }
): MetaLineup[] {
  const dailyByKey = new Map((daily ?? []).map((g) => [g.key, g]))
  const scored = version
    .filter((g) => g.stats.games >= opts.minGames)
    .map((g) => {
      const score = metaScore(g.stats)
      const d = dailyByKey.get(g.key)
      let trend: MetaLineup['trend'] = null
      let trendDelta: number | null = null
      if (d && d.stats.games >= 30) {
        // 当天样本少，收缩更强（K 不变，n 小自然靠拢均值）
        trendDelta = Math.round((metaScore(d.stats) - score) * 1000) / 1000
        trend = trendDelta > 0.05 ? 'up' : trendDelta < -0.05 ? 'down' : 'flat'
      }
      return {
        ...g,
        score: Math.round(score * 10000) / 10000,
        trend,
        trendDelta,
        ...(g.source === 'zm' && opts.tier ? { detailParams: zmDetailParams(g, opts.tier) } : {})
      }
    })
  return assignTiers(scored)
}

// ---------------------------------------------------------------- MetaTFT（外服高分段）

/** MetaTFT comps_data（阵容聚类）+ comps_stats（Master+ 名次分布）→ 阵容 */
export function parseMetaTft(compsData: any, compsStats: any): ZmGroupData | null {
  const details = compsData?.results?.data?.cluster_details
  if (!details || typeof details !== 'object') return null
  const stats = new Map<string, number[]>()
  for (const r of Array.isArray(compsStats?.results) ? compsStats.results : []) {
    if (r?.cluster && Array.isArray(r.places)) stats.set(String(r.cluster), r.places.map(num))
  }
  const groups: MetaLineupBase[] = []
  let totalGames = 0
  for (const c of Object.values<any>(details)) {
    const id = String(c?.Cluster ?? '')
    const places = stats.get(id)
    if (!places || places.length < 8) continue
    const count = places.length > 8 ? places[8] : places.slice(0, 8).reduce((a, b) => a + b, 0)
    if (!count) continue
    const avg = places.slice(0, 8).reduce((a, p, i) => a + p * (i + 1), 0) / count
    const units = String(c.units_string ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!units.length) continue
    const builds: any[] = Array.isArray(c.builds) ? c.builds : []
    const top = [...builds].sort((a, b) => num(b.count) - num(a.count))
    const carryBuild = top[0]
    const carry = String(carryBuild?.unit ?? units[0])
    const assistBuild = top.find((b) => b.unit && b.unit !== carry)
    totalGames += count
    groups.push({
      key: `mt:${id}`,
      source: 'metatft',
      carry,
      // MetaTFT 的 traits_string 后缀是档位序号不是人数，人数由渲染进程按棋子羁绊重新数
      traits: [],
      minorTraits: [],
      units,
      carryItems: (carryBuild?.buildName ?? []).map(String),
      assist: assistBuild ? String(assistBuild.unit) : null,
      assistItems: (assistBuild?.buildName ?? []).map(String),
      stats: {
        games: count,
        avgRank: avg,
        top4: places.slice(0, 4).reduce((a, b) => a + b, 0) / count,
        top1: places[0] / count,
        useRate: 0
      },
      variants: 1,
      levelling: typeof c.levelling === 'string' ? c.levelling : undefined
      // top_augments 一律不读
    })
  }
  const total = totalGames || 1
  for (const g of groups) g.stats.useRate = g.stats.games / total
  const updated = num(compsData?.updated ?? compsData?.results?.updated)
  return {
    statDate: updated ? cstDate(updated) : '',
    period: String(compsData?.tft_set ?? compsData?.results?.data?.tft_set ?? ''),
    groups,
    totalGames
  }
}

/** 毫秒 → 北京时间 YYYY-MM-DD */
export function cstDate(ms: number) {
  return new Date(ms + 8 * 3600_000).toISOString().slice(0, 10)
}

// ---------------------------------------------------------------- 版本 / 赛季

export interface TftVersionInfo {
  /** 掌盟最近的云顶版本，如 19.2（去掉 build 号） */
  zmVersion: string
  /** versionconfig 首项赛季，如 s19 */
  season: string
  /** versionconfig 首项客户端版本，如 16.24 */
  clientVersion: string
}

export function parseRecentVersions(raw: any): string {
  const d = zmDataWith(raw, 'list')
  const list: any[] = Array.isArray(d?.list) ? d.list : []
  // 列表里混着云顶版本（19.2.x）和客户端版本（16.24.x）；云顶赛季号总比客户端大版本大，取 (大, 小) 最大的一个。
  // 版本号去掉 build（19.2.6144448 → 19.2）
  let best: [number, number] | null = null
  for (const x of list) {
    const m = /^(\d+)\.(\d+)/.exec(String(x?.version_id ?? ''))
    if (!m) continue
    const v: [number, number] = [Number(m[1]), Number(m[2])]
    if (!best || v[0] > best[0] || (v[0] === best[0] && v[1] > best[1])) best = v
  }
  return best ? `${best[0]}.${best[1]}` : ''
}

export function parseVersionConfig(raw: any): { season: string; clientVersion: string } {
  const first = Array.isArray(raw) ? raw.find((x) => !x?.booleanPreVersion) ?? raw[0] : null
  return {
    season: String(first?.idSeason ?? ''),
    clientVersion: String(first?.arrVersionLimit?.[0] ?? '')
  }
}

/** 版本键：任何一个变化（新补丁 / 新赛季）就整体清掉阵容 / 强化 / 棋子缓存 */
export function versionKeyOf(v: Partial<TftVersionInfo>) {
  return [v.zmVersion || '?', v.season || '?', v.clientVersion || '?'].join('|')
}

/** 两个版本键是否「确定不同」：任一边有未知段（?）时只比较已知段 */
export function versionChanged(prev: string | null | undefined, next: string | null | undefined) {
  if (!prev || !next) return false
  const a = prev.split('|')
  const b = next.split('|')
  return a.some((x, i) => x !== '?' && b[i] && b[i] !== '?' && x !== b[i])
}

// ---------------------------------------------------------------- 新鲜度

export const META_REFRESH_EVERY = 6 * 3600_000
export const META_CACHE_TTL = 24 * 3600_000
export const META_STALE_AFTER = 48 * 3600_000

/** 统计日期（北京时间当天结束）距今多久；超过 48 小时标黄 */
export function metaAge(statDate: string, now = Date.now()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(statDate || '')
  if (!m) return { ms: null as number | null, stale: true }
  const end = Date.parse(`${m[1]}-${m[2]}-${m[3]}T23:59:59+08:00`)
  const ms = Math.max(0, now - end)
  return { ms, stale: ms > META_STALE_AFTER }
}
