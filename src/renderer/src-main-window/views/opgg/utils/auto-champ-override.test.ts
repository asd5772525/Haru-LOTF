import { describe, expect, it } from 'vitest'

import { autoChampConfigKeys, resolveAutoChampOverride } from './auto-champ-override'

const settings = (enabled: boolean) => ({
  enabled,
  runesV2: { 222: { aram: { primaryStyleId: 8000 } }, 1: { normal: {} } },
  summonerSpells: { 222: { aram: null as any, 'ranked-default': [4, 32] } }
})

describe('auto-champ-override (merged 大乱斗 符文与技能)', () => {
  it('maps KIWI and ARAM to the aram preset', () => {
    expect(autoChampConfigKeys({ championId: 1, gameMode: 'KIWI', queueType: 'KIWI' })).toEqual(['aram'])
    expect(autoChampConfigKeys({ championId: 1, gameMode: 'ARAM', queueType: 'ARAM_UNRANKED_5x5' })).toEqual(['aram'])
    expect(
      autoChampConfigKeys({ championId: 1, gameMode: 'CLASSIC', queueType: 'RANKED_SOLO_5x5', assignedPosition: 'top' })
    ).toEqual(['ranked-top', 'ranked-default'])
    expect(autoChampConfigKeys({ championId: 1, gameMode: 'CHERRY', queueType: 'x' })).toEqual([])
  })

  it('per-champion override wins only when enabled', () => {
    const q = { championId: 222, gameMode: 'KIWI', queueType: 'KIWI' }
    expect(resolveAutoChampOverride(settings(true), q)).toEqual({
      hasRunesConfig: true,
      hasSummonerSpellsConfig: false
    })
    // 关掉「按英雄自定义」：配置保留但不生效，推荐照常自动换
    expect(resolveAutoChampOverride(settings(false), q)).toEqual({
      hasRunesConfig: false,
      hasSummonerSpellsConfig: false
    })
  })

  it('no champion / unconfigured champion → recommendation applies', () => {
    expect(resolveAutoChampOverride(settings(true), { championId: null, gameMode: 'ARAM', queueType: '' }).hasRunesConfig).toBe(false)
    expect(resolveAutoChampOverride(settings(true), { championId: 99, gameMode: 'ARAM', queueType: '' }).hasRunesConfig).toBe(false)
  })
})
