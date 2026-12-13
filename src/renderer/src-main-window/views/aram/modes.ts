/** 大乱斗类模式：极地大乱斗 ARAM、海克斯大乱斗 KIWI */
export const ARAM_MODES = new Set(['ARAM', 'KIWI'])

/** 根据模式决定属于哪个「世界」：云顶或大乱斗；其它模式（召唤师峡谷等）不归属任何一边 */
export function worldOfGameMode(gameMode: string | null | undefined): 'tft' | 'aram' | null {
  if (!gameMode) return null
  if (gameMode === 'TFT') return 'tft'
  if (ARAM_MODES.has(gameMode)) return 'aram'
  return null
}
