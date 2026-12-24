import { describe, expect, it } from 'vitest'

import { DEFAULT_SHOP_ODDS, levelHint } from './odds'

describe('shop odds / level hint', () => {
  it('每个等级概率加起来 100', () => {
    for (const odds of Object.values(DEFAULT_SHOP_ODDS)) {
      expect(odds.reduce((a, b) => a + b, 0)).toBe(100)
    }
  })

  it('当前等级的概率和升级经验', () => {
    expect(levelHint(7)).toEqual({ level: 7, odds: [16, 30, 43, 10, 1], xpToNext: 60, buysToNext: 15 })
    expect(levelHint(8, 20)).toMatchObject({ xpToNext: 48, buysToNext: 12 })
  })

  it('满级没有下一级，超范围夹住', () => {
    expect(levelHint(10)).toMatchObject({ level: 10, xpToNext: null, buysToNext: null })
    expect(levelHint(99).level).toBe(10)
    expect(levelHint(0).level).toBe(1)
  })
})
