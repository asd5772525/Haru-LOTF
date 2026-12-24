import { describe, expect, it } from 'vitest'

import { charInitial, fuzzyFilter, fuzzyScore, initialsOf } from './pinyin'

describe('pinyin initials', () => {
  it('uses the generated name table (phrase readings + polyphones)', () => {
    expect(initialsOf('高级贷款')).toEqual(['gjdk', 'gjdx'])
    expect(initialsOf('K/DA纹章')[0]).toBe('kdawz')
    expect(initialsOf('重聚演出')[0]).toBe('cjyc')
  })
  it('falls back to the GB2312 char table for unknown names', () => {
    expect(charInitial('金')).toBe('j')
    expect(charInitial('子')).toBe('z')
    expect(initialsOf('金子测试')).toEqual(['jzcs'])
  })
  it('matches initials, Chinese substrings and mixed input', () => {
    expect(fuzzyScore('金字塔骗局', 'jz')).toBeGreaterThan(80)
    expect(fuzzyScore('高级贷款', 'gjdk')).toBeGreaterThan(90)
    expect(fuzzyScore('高级贷款', '贷款')).toBeGreaterThan(50)
    expect(fuzzyScore('高级贷款', '金')).toBe(-1)
    expect(fuzzyScore('金字塔骗局', '金z')).toBeGreaterThan(0)
    expect(fuzzyScore('高级贷款', 'zz')).toBe(-1)
    expect(fuzzyFilter(['高级贷款', '金字塔骗局', '小金字'], 'jz', (x) => x)).toEqual(['金字塔骗局', '小金字'])
  })
})
