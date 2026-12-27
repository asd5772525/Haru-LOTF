/**
 * 1.6.42 小窗 B 的纯逻辑：散件 → 装备（按钉住阵容主C 的毕业装优先级贪心分配）、阵容勾选进度、两星计数。
 * 全部基于用户手动点选，不读游戏画面或内存。
 */
import type { OverlayComponent, OverlayItem, OverlayLineup, OverlayLineupHero } from './lineup-insights'

export interface CraftPick {
  item: OverlayItem
  hero: OverlayLineupHero
  /** 第几个钉住的阵容（0 = 主阵容） */
  lineup: number
  /** 这件在该英雄装备里的顺序（0 = 最优先） */
  rank: number
}

export interface CraftNear extends CraftPick {
  /** 还缺的散件 key */
  miss: string[]
}

/** 优先级：主阵容在前；同一阵容里主C → 其他带装英雄；同一英雄按推荐顺序 */
export function craftQueue(lineups: (OverlayLineup | null | undefined)[]) {
  const out: CraftPick[] = []
  const seen = new Set<string>()
  lineups.forEach((l, li) => {
    if (!l) return
    for (const h of l.heroes) {
      h.items.forEach((item, rank) => {
        if (!item.formula || item.formula.length !== 2) return
        const k = `${h.name}|${item.key ?? item.name}`
        if (seen.has(k)) return
        seen.add(k)
        out.push({ item, hero: h, lineup: li, rank })
      })
    }
  })
  return out
}

export function craftPlan(lineups: (OverlayLineup | null | undefined)[], held: Record<string, number>) {
  const pool: Record<string, number> = {}
  for (const [k, v] of Object.entries(held)) if (v > 0) pool[k] = v
  const made: CraftPick[] = []
  const near: CraftNear[] = []
  for (const p of craftQueue(lineups)) {
    const need: Record<string, number> = {}
    for (const k of p.item.formula!) need[k] = (need[k] ?? 0) + 1
    const miss: string[] = []
    for (const [k, n] of Object.entries(need)) {
      for (let i = 0; i < n - Math.max(0, pool[k] ?? 0); i++) miss.push(k)
    }
    if (!miss.length) {
      for (const [k, n] of Object.entries(need)) pool[k] -= n
      made.push(p)
    } else if (miss.length === 1) {
      near.push({ ...p, miss })
    }
  }
  // 差 1 件：只留手里确实有另一半的（miss 1 = 另一半已在池子里），按优先级
  return {
    made,
    near,
    left: Object.entries(pool)
      .filter(([, n]) => n > 0)
      .map(([key, n]) => ({ key, n }))
  }
}

/** 阵容勾选进度 */
export function tickProgress(l: OverlayLineup | null | undefined, ticked: string[]) {
  const ids = new Set(ticked)
  const heroes = l?.heroes ?? []
  const have = heroes.filter((h) => ids.has(h.heroId))
  return {
    have: have.length,
    total: heroes.length,
    missing: heroes.filter((h) => !ids.has(h.heroId))
  }
}

/** 要追星的棋子：推荐 3 星的全部（追三），以及 4/5 费的主C / 带装棋子（两星） */
export function chaseTargets(l: OverlayLineup | null | undefined) {
  return (l?.heroes ?? [])
    .filter((h) => (h.star ?? 1) >= 3 || (h.cost >= 4 && (h.carry || h.items.length > 0)))
    .map((h) => ({ hero: h, need: (h.star ?? 2) >= 3 ? 9 : 3, label: (h.star ?? 2) >= 3 ? '三星' : '两星' }))
}

export const componentByKey = (list: OverlayComponent[] | undefined) =>
  new Map((list ?? []).map((c) => [c.key, c]))
