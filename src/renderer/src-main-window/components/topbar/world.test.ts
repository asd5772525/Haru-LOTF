import { describe, expect, it } from 'vitest'

import { gameflowStepIndex, worldSteps } from './world'

describe('gameflowStepIndex', () => {
  it('大乱斗：大厅 → 匹配 → 选人 → 对局中 → 结算', () => {
    expect(gameflowStepIndex('Lobby', 'aram')).toBe(0)
    expect(gameflowStepIndex('ReadyCheck', 'aram')).toBe(1)
    expect(gameflowStepIndex('ChampSelect', 'aram')).toBe(2)
    expect(gameflowStepIndex('InProgress', 'aram')).toBe(3)
    expect(gameflowStepIndex('EndOfGame', 'aram')).toBe(4)
  })

  it('云顶没有选人页，ChampSelect 算作匹配', () => {
    expect(gameflowStepIndex('ChampSelect', 'tft')).toBe(1)
    expect(gameflowStepIndex('InProgress', 'tft')).toBe(2)
    expect(gameflowStepIndex('PreEndOfGame', 'tft')).toBe(3)
    expect(worldSteps('tft')).toHaveLength(4)
  })

  it('未知或空阶段回到大厅', () => {
    expect(gameflowStepIndex(null, 'aram')).toBe(0)
    expect(gameflowStepIndex('None', 'tft')).toBe(0)
  })
})
