/**
 * 云顶经济：升级花费与利息
 * 升级经验来自 Set 19（19.1 补丁）：到 2~10 级分别需要 2、2、6、10、20、36、60、68、68 点经验。
 * 每 4 金币买 4 点经验；每回合自然获得 2 点；利息每 10 金币 1 块，最多 5 块。
 */

/** 下标为当前等级，值为升到下一级需要的经验 */
export const XP_TO_NEXT: Record<number, number> = {
  1: 2,
  2: 2,
  3: 6,
  4: 10,
  5: 20,
  6: 36,
  7: 60,
  8: 68,
  9: 68
}

export const MAX_LEVEL = 10

export function interestOf(gold: number) {
  return Math.min(5, Math.max(0, Math.floor(gold / 10)))
}

/** 从当前等级与经验到目标等级还差多少经验 */
export function xpNeeded(level: number, currentXp: number, targetLevel: number) {
  let need = 0
  for (let l = level; l < Math.min(targetLevel, MAX_LEVEL); l++) {
    need += XP_TO_NEXT[l] ?? 0
  }
  return Math.max(0, need - Math.max(0, currentXp))
}

export interface LevelPlan {
  targetLevel: number
  xpNeeded: number
  /** 直接买经验需要的金币（4 的倍数） */
  goldNeeded: number
  /** 等下回合自然经验后再买需要的金币 */
  goldNeededNextRound: number
  goldLeft: number
  interestAfter: number
  affordable: boolean
}

export function planLevels(level: number, currentXp: number, gold: number): LevelPlan[] {
  const plans: LevelPlan[] = []
  for (let target = level + 1; target <= MAX_LEVEL; target++) {
    const need = xpNeeded(level, currentXp, target)
    const goldNeeded = Math.ceil(need / 4) * 4
    const goldNeededNextRound = Math.ceil(Math.max(0, need - 2) / 4) * 4
    plans.push({
      targetLevel: target,
      xpNeeded: need,
      goldNeeded,
      goldNeededNextRound,
      goldLeft: gold - goldNeeded,
      interestAfter: interestOf(Math.max(0, gold - goldNeeded)),
      affordable: gold >= goldNeeded
    })
  }
  return plans
}

/** 能花多少金币而不掉利息档（例如 54 → 可花 4 仍保 50） */
export function spendableKeepingInterest(gold: number) {
  const keep = Math.min(50, Math.floor(gold / 10) * 10)
  return Math.max(0, gold - keep)
}
