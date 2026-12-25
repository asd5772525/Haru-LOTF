/**
 * 1.6.57：掌盟「海克斯大乱斗」版本数据（hex_station / hex_hero_*，按版本出数，比 fuwen_* 日榜多胜率、提升、评级）。
 * 接口参数与字段顺序参考 LeagueAkari（MIT）的 qq101 适配（2026-12-20），2026-12-25 实测可用。
 * 返回：data.result = JSON 字符串（{ dtstatdate, datadetails | data_details }），空字符串表示该版本暂无数据。
 * 无 CORS 头，只能在主进程请求。
 */

export const ZM_ODP = 'https://mlol.qt.qq.com/go/battle_info/odp_proxy'
export const ZM_VERSION_LIST_URL = 'https://mlol.qt.qq.com/go/database/versionlist?zone=lol&from=h5'

const RARITY: Record<string, 'kSilver' | 'kGold' | 'kPrismatic' | null> = {
  '-1': null,
  '1': 'kSilver',
  '2': 'kGold',
  '3': 'kPrismatic'
}

export const HEX_HERO_RANK_URL = (patch: string) =>
  `${ZM_ODP}/hex_station_hero_rank?version_id=${encodeURIComponent(patch)}&sort_metric=1&sort_order=2`

export const HEX_HERO_AUGMENTS_URL = (patch: string, championId: number) =>
  `${ZM_ODP}/hex_hero_augment_performance?version_id=${encodeURIComponent(patch)}&championid=${championId}` +
  '&city_id=255&stage=255&rarity=255&gain_filter=255&sort_metric=1&sort_order=2'

/** 版本列表 → 只留 16.24 这种名字，新的在前 */
export function parseVersionNames(raw: any): string[] {
  if (!raw || raw.code !== 0 || !Array.isArray(raw.data)) return []
  return raw.data.map((r: any) => String(r?.name ?? '')).filter((n: string) => /^\d{1,2}\.\d{1,2}$/.test(n))
}

/** 取 data.result 里的 JSON；空字符串 / 失败返回 null */
export function hexPayload(raw: any): Record<string, any> | null {
  if (!raw || raw.code !== 0 || !raw.data) return null
  const s = raw.data.result
  if (typeof s !== 'string' || !s) return null
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}

function rows(value: unknown): string[][] {
  const s = typeof value === 'string' ? value : ''
  return s === '' || s === '-1' ? [] : s.split('#').map((r) => r.split('_'))
}

const pct = (v: string) => {
  const n = Number(v)
  return Number.isFinite(n) ? n / 100 : 0
}

export interface HexHeroAugment {
  id: number
  rank: number
  rarity: 'kSilver' | 'kGold' | 'kPrismatic' | null
  /** 局数 */
  games: number
  /** 胜率 0..1 */
  winRate: number
  /** 相对英雄平均胜率的提升（百分点 / 100，可为负） */
  lift: number
  /** S/A/B/C */
  grade: string
}

/** 单英雄强化表现：rank_id_rarity_gain_games_winRate_lift_reliable_upper_grade */
export function parseHexHeroAugments(raw: any): { statDate: string | null; augments: HexHeroAugment[] } | null {
  const p = hexPayload(raw)
  if (!p) return null
  const augments = rows(p.data_details)
    .filter((r) => r.length >= 10 && r[1] !== '0' && Number(r[1]) > 0)
    .map((r) => ({
      id: Number(r[1]),
      rank: Number(r[0]) || 0,
      rarity: RARITY[r[2]] ?? null,
      games: Number(r[4]) || 0,
      winRate: pct(r[5]),
      lift: pct(r[6]),
      grade: String(r[9] ?? '').trim().toUpperCase()
    }))
  return { statDate: p.dtstatdate ? String(p.dtstatdate) : null, augments }
}

export interface HexHeroRankItem {
  championId: number
  rank: number
  /** S/A/B/C */
  grade: string
  winRate: number
  pickRate: number
}

/** 英雄版本榜：rank_id_grade_winRate_wins_pickRate_… */
export function parseHexHeroRank(raw: any): { statDate: string | null; heroes: HexHeroRankItem[] } | null {
  const p = hexPayload(raw)
  if (!p) return null
  const heroes = rows(p.datadetails)
    .filter((r) => r.length >= 6 && Number(r[1]) > 0)
    .map((r) => ({
      championId: Number(r[1]),
      rank: Number(r[0]) || 0,
      grade: String(r[2] ?? '').toUpperCase(),
      winRate: pct(r[3]),
      pickRate: pct(r[5])
    }))
  return heroes.length ? { statDate: p.dtstatdate ? String(p.dtstatdate) : null, heroes } : null
}
