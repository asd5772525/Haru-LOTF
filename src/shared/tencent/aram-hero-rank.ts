/**
 * 掌上英雄联盟：海克斯大乱斗英雄排行（国服）
 * 接口：fuwen_aram_hero_rank_v2?dtstatdate=YYYYMMDD
 * data._fieldValues.<key> = JSON 字符串 { listcollect }，
 * listcollect 每条以 # 分隔：`英雄ID_名次_趋势_胜率_登场率_搭档..._..._常用海克斯`
 * 当天数据通常要第二天才有，所以按日期往前找。
 */

export const TENCENT_ARAM_HERO_RANK_URL = (statDate: string) =>
  `https://mlol.qt.qq.com/go/battle_info/odp_proxy/fuwen_aram_hero_rank_v2?dtstatdate=${statDate}`

export interface AramHeroRankItem {
  championId: number
  /** 官方名次，1 最强 */
  rank: number
  /** 胜率 0..1 */
  winRate: number
  /** 登场率 0..1 */
  pickRate: number
}

export interface AramHeroRank {
  statDate: string
  heroes: AramHeroRankItem[]
  /** 接口失败时返回的本地缓存 */
  stale?: boolean
}

export type AramHeroVerdict = 'recommended' | 'avoid' | 'neutral'

const RECORD_RE = /^(\d+)_(\d+)_[^_]*_(\d+(?:\.\d+)?)_(\d+(?:\.\d+)?)(?:_|$)/

export function parseAramHeroRank(raw: any, statDate: string): AramHeroRank | null {
  if (raw?.code !== undefined && raw.code !== 0) return null
  const values = raw?.data?._fieldValues
  if (!values || typeof values !== 'object') return null
  const first = Object.values(values)[0]
  if (typeof first !== 'string') return null

  let payload: any
  try {
    payload = JSON.parse(first)
  } catch {
    return null
  }

  const heroes: AramHeroRankItem[] = []
  const seen = new Set<number>()
  for (const rec of String(payload?.listcollect ?? '').split('#')) {
    const m = RECORD_RE.exec(rec.trim())
    if (!m) continue
    const championId = Number(m[1])
    if (seen.has(championId)) continue
    seen.add(championId)
    heroes.push({
      championId,
      rank: Number(m[2]),
      winRate: Number(m[3]),
      pickRate: Number(m[4])
    })
  }

  if (!heroes.length) return null
  heroes.sort((a, b) => a.rank - b.rank)
  return { statDate, heroes }
}

/** 最近几天的统计日期（北京时间），从昨天开始往前 */
export function recentStatDates(now = new Date(), days = 4): string[] {
  const out: string[] = []
  const beijing = new Date(now.getTime() + 8 * 3600 * 1000)
  for (let i = 1; i <= days; i++) {
    const d = new Date(beijing.getTime() - i * 86400 * 1000)
    out.push(
      `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`
    )
  }
  return out
}

/** 前 25% 推荐，后 25% 不推荐 */
export function aramHeroVerdict(rank: number, total: number): AramHeroVerdict {
  if (!total || !rank) return 'neutral'
  if (rank <= Math.ceil(total * 0.25)) return 'recommended'
  if (rank > Math.floor(total * 0.75)) return 'avoid'
  return 'neutral'
}
