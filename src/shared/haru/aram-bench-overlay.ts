/**
 * 1.6.46：大乱斗 / 海克斯大乱斗选人时，置顶小窗显示「我的英雄 + 替补席」按掌盟国服胜率排序（前 10）。
 * 主窗口在选人阶段写快照，离开选人（进入对局）清空，小窗回到原来的内容（推荐海克斯 / 云顶阵容）。
 */
import type { AramHeroRankItem } from '@shared/tencent/aram-hero-rank'

export interface AramBenchRow {
  championId: number
  name: string
  icon: string | null
  /** 0..1；掌盟没有这个英雄时为 null */
  winRate: number | null
  rank: number | null
  /** T1..T5，按国服名次百分位 */
  tier: string | null
  /** 我当前的英雄 */
  mine: boolean
}

export interface AramOverlayBench {
  gameId: number | null
  statDate: string | null
  rows: AramBenchRow[]
  /** 替补席 + 我一共几个（可能多于显示的行数） */
  total: number
  at: number
}

/** 名次 → T1..T5：前 10% / 30% / 60% / 85% / 其余 */
export function aramHeroTier(rank: number | null | undefined, total: number): string | null {
  if (!rank || rank <= 0 || !total) return null
  const p = rank / total
  if (p <= 0.1) return 'T1'
  if (p <= 0.3) return 'T2'
  if (p <= 0.6) return 'T3'
  if (p <= 0.85) return 'T4'
  return 'T5'
}

/**
 * 我的英雄 + 替补席去重，按胜率降序（没数据的排最后），取前 limit 个；
 * 我的英雄一定在列表里（排不进前 limit 时替换掉最后一个）。
 */
export function rankAramBench(opts: {
  myChampionId: number | null | undefined
  benchChampionIds: readonly number[]
  heroes: readonly AramHeroRankItem[]
  nameOf?: (id: number) => string
  iconOf?: (id: number) => string | null
  limit?: number
}): { rows: AramBenchRow[]; total: number } {
  const limit = opts.limit ?? 10
  const byId = new Map(opts.heroes.map((h) => [h.championId, h]))
  const total = opts.heroes.length
  const ids: number[] = []
  const my = opts.myChampionId && opts.myChampionId > 0 ? opts.myChampionId : null
  if (my) ids.push(my)
  for (const id of opts.benchChampionIds) if (id > 0 && !ids.includes(id)) ids.push(id)

  const rows: AramBenchRow[] = ids.map((id) => {
    const h = byId.get(id)
    return {
      championId: id,
      name: opts.nameOf?.(id) ?? String(id),
      icon: opts.iconOf?.(id) ?? null,
      winRate: h ? h.winRate : null,
      rank: h ? h.rank : null,
      tier: h ? aramHeroTier(h.rank, total) : null,
      mine: id === my
    }
  })
  rows.sort((a, b) => {
    if (a.winRate === null && b.winRate === null) return Number(b.mine) - Number(a.mine)
    if (a.winRate === null) return 1
    if (b.winRate === null) return -1
    return b.winRate - a.winRate
  })
  let out = rows.slice(0, limit)
  if (my && !out.some((r) => r.mine)) {
    out = [...out.slice(0, limit - 1), rows.find((r) => r.mine)!]
  }
  return { rows: out, total: ids.length }
}
