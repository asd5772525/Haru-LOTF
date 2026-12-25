import { describe, expect, it } from 'vitest'

import { levelHint } from './odds'
import { BUILTIN_TFT_TABLES } from './tables'

describe('云顶数值表覆盖', () => {
  it('没有远程表时用内置数值', () => {
    expect(levelHint(8).odds).toEqual([15, 20, 32, 30, 3])
    expect(levelHint(8, 0, null).xpToNext).toBe(68)
  })

  it('远程表覆盖商店概率和升级经验', () => {
    const tables = { shopOdds: { '8': [10, 20, 30, 35, 5] as [number, number, number, number, number] }, xpToNext: { '7': 56 } }
    expect(levelHint(8, 0, tables).odds).toEqual([10, 20, 30, 35, 5])
    expect(levelHint(7, 0, tables).xpToNext).toBe(56)
    expect(levelHint(7, 0, tables).buysToNext).toBe(14)
    // 表里没有的等级退回内置
    expect(levelHint(9, 0, tables).odds).toEqual([10, 17, 25, 33, 15])
  })

  it('满级没有下一级经验', () => {
    expect(levelHint(10, 0, BUILTIN_TFT_TABLES).xpToNext).toBeNull()
  })
})
