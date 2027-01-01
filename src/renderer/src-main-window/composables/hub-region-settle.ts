/** 1.6.97：选人中英雄稳定这么久不变就算「拿到了」 */
export const CHAMP_SETTLE_MS = 4000

/**
 * 1.6.97：什么时候把选人中的英雄当作「拿到的英雄」（决定城邦），返回要等的毫秒数。
 * - 不在选人阶段（对局中 / 大厅）：马上算
 * - 选人最后阶段（FINALIZATION）：马上算
 * - 其余选人时间（大乱斗换替补、重随）：等英雄 4 秒不变再算
 */
export function settleDelay(i: {
  phase: string | null | undefined
  timerPhase: string | null | undefined
}): number {
  if (i.phase !== 'ChampSelect') return 0
  if (i.timerPhase === 'FINALIZATION') return 0
  return CHAMP_SETTLE_MS
}
