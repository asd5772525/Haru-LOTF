/**
 * 掌上英雄联盟（mlol.qt.qq.com）海克斯大乱斗：单英雄强化符文排行
 * 返回结构：data._fieldValues.<任意key> = JSON 字符串，其中 augment_json_irank 形如
 *   `255:<名次>|<英雄>|<符文ID>|255|<选取率0-1>|<S|A|B|C>#...`（全部稀有度混排，按评级排序）
 * 该接口无 CORS 头，只能在主进程请求。
 */

export const TENCENT_HEXTECH_RANK_URL = (championId: number) =>
  `https://mlol.qt.qq.com/go/battle_info/odp_proxy/fuwen_hero_rank?championid=${championId}`

export const TIER_ORDER = ['S', 'A', 'B', 'C', 'D'] as const

export interface TencentAugmentRankItem {
  id: number
  /** 0=S 1=A 2=B 3=C 4=D，与 OP.GG 的 tier 数值含义一致 */
  tier: number
  /** 选取率 0..1 */
  pickRate: number
  rank: number
}

export interface TencentHextechRank {
  championId: number
  statDate: string | null
  augments: TencentAugmentRankItem[]
  /** 接口失败时返回的本地缓存 */
  stale?: boolean
}

function parseFieldPayload(raw: any): Record<string, string> | null {
  const values = raw?.data?._fieldValues
  if (!values || typeof values !== 'object') return null
  const first = Object.values(values)[0]
  if (typeof first !== 'string') return null
  try {
    return JSON.parse(first)
  } catch {
    return null
  }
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
      tier: tierIndex === -1 ? TIER_ORDER.length : tierIndex
    })
  }

  augments.sort((a, b) => a.tier - b.tier || a.rank - b.rank)

  return {
    championId,
    statDate: payload.dtstatdate ? String(payload.dtstatdate) : null,
    augments
  }
}

/** 主进程 shard 的 IPC 命名空间（与 main/shards/tencent-data 保持一致） */
export const TENCENT_DATA_NAMESPACE = 'tencent-data-main'

/** 转成 OP.GG 窗口里强化符文组件使用的结构；performance 无此数据，置 0，popular 为选取率 */
export function tencentRankToKiwiAugments(rank: TencentHextechRank) {
  return {
    data: rank.augments.map((a) => ({
      id: a.id,
      tier: a.tier,
      performance: 0,
      popular: Math.round(a.pickRate * 10000) / 100
    }))
  }
}
