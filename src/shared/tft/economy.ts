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

