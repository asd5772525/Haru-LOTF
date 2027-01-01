import { describe, expect, it } from 'vitest'

import { CHAMP_SETTLE_MS, settleDelay } from './hub-region-settle'

describe('settleDelay（1.6.97 城邦写入时机）', () => {
  it('选人中（换替补 / 重随）等英雄稳定 4 秒', () => {
    expect(settleDelay({ phase: 'ChampSelect', timerPhase: 'BAN_PICK' })).toBe(CHAMP_SETTLE_MS)
    expect(settleDelay({ phase: 'ChampSelect', timerPhase: undefined })).toBe(CHAMP_SETTLE_MS)
  })
  it('选人最后阶段马上写入', () => {
    expect(settleDelay({ phase: 'ChampSelect', timerPhase: 'FINALIZATION' })).toBe(0)
  })
  it('进入对局 / 不在选人：马上写入', () => {
    for (const phase of ['GameStart', 'InProgress', 'None', null]) {
      expect(settleDelay({ phase, timerPhase: 'BAN_PICK' })).toBe(0)
    }
  })
})
