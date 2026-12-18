/** 大乱斗类模式：极地大乱斗 ARAM、海克斯大乱斗 KIWI */
export const ARAM_MODES = new Set(['ARAM', 'KIWI'])

import { BUILD_MODE_KEYS } from '@shared/haru/build-modes'

/**
 * 根据模式决定属于哪个「世界」：云顶或大乱斗；其它模式（召唤师峡谷排位 / 匹配、斗魂竞技场等）不归属任何一边。
 * 1.6.40：无限火力 / 克隆 / 极限闪击等轮换娱乐模式也归到大乱斗页（选人时显示出装、写装备页）。
 */
export function worldOfGameMode(gameMode: string | null | undefined): 'tft' | 'aram' | null {
  if (!gameMode) return null
  if (gameMode === 'TFT') return 'tft'
  if (ARAM_MODES.has(gameMode) || BUILD_MODE_KEYS.has(gameMode)) return 'aram'
  return null
}
