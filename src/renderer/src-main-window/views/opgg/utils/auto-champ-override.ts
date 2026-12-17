/**
 * 「按英雄自定义（覆盖推荐）」：设置 → 大乱斗 → 符文与技能。
 *
 * 1.6.35 起和 Haru 自动换符文 / 技能合并成一处：
 * - 总开关（haru-aram-auto-loadout-v1）决定英雄确定后要不要自动换；
 * - 按英雄自定义开着、且这个英雄在当前模式下配过，就用自定义的（主进程 auto-champ-config 负责写入），
 *   Haru 推荐那一项跳过，两边不会同时改；
 * - 按英雄自定义关着时，配置还在但不生效，全部按推荐来（以前关掉后推荐也会被跳过，等于两边都不换）。
 */

// 对齐 auto champ config 的模式 key
export const AUTO_CHAMP_CONFIG_GAME_MODE_MAP: Record<string, string> = {
  CLASSIC: 'normal',
  URF: 'urf',
  ARAM: 'aram',
  KIWI: 'aram',
  NEXUSBLITZ: 'nexusblitz',
  ULTBOOK: 'ultbook'
}

export interface AutoChampOverrideSettings {
  enabled: boolean
  runesV2: object
  summonerSpells: object
}

export interface AutoChampOverrideQuery {
  championId: number | null
  gameMode: string
  queueType: string
  assignedPosition?: string | null
}

export function autoChampConfigKeys(q: AutoChampOverrideQuery): string[] {
  if (q.gameMode === 'CLASSIC') {
    if (q.queueType.startsWith('RANKED_')) {
      return [`ranked-${q.assignedPosition ?? 'undefined'}`, 'ranked-default']
    }
    return ['normal']
  }
  const mapped = AUTO_CHAMP_CONFIG_GAME_MODE_MAP[q.gameMode]
  return mapped ? [mapped] : []
}

export function resolveAutoChampOverride(
  s: AutoChampOverrideSettings,
  q: AutoChampOverrideQuery
): { hasRunesConfig: boolean; hasSummonerSpellsConfig: boolean } {
  const none = { hasRunesConfig: false, hasSummonerSpellsConfig: false }
  if (!s.enabled || !q.championId) return none
  const keys = autoChampConfigKeys(q)
  if (!keys.length) return none
  const runes = (s.runesV2 as Record<number, Record<string, unknown> | undefined>)[q.championId]
  const spells = (s.summonerSpells as Record<number, Record<string, unknown> | undefined>)[q.championId]
  return {
    hasRunesConfig: keys.some((k) => Boolean(runes?.[k])),
    hasSummonerSpellsConfig: keys.some((k) => Boolean(spells?.[k]))
  }
}
