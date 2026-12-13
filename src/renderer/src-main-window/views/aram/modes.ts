/** 大乱斗类模式：极地大乱斗 ARAM、海克斯大乱斗 KIWI */
export const ARAM_MODES = new Set(['ARAM', 'KIWI'])

/** 根据模式决定属于哪个「世界」：云顶或大乱斗（其他模式归到大乱斗页，显示英雄数据） */
export function worldOfGameMode(gameMode: string | null | undefined): 'tft' | 'aram' | null {
  if (!gameMode) return null
  if (gameMode === 'TFT') return 'tft'
  return 'aram'
}
