import { describe, expect, it } from 'vitest'

import { parseHexHeroAugments, parseHexHeroRank, parseVersionNames } from './hex-station'

const wrap = (obj: any) => ({ code: 0, data: { _fieldValues: { R1: '' }, result: JSON.stringify(obj) } })

describe('掌盟 hex_station 解析（2026-12-25 实测格式）', () => {
  it('版本列表只留 x.y', () => {
    expect(parseVersionNames({ code: 0, data: [{ name: '16.24' }, { name: '测试服' }, { name: '16.23' }] })).toEqual([
      '16.24',
      '16.23'
    ])
  })

  it('单英雄强化：过滤 id 0，百分数转比例', () => {
    const r = parseHexHeroAugments(
      wrap({
        dtstatdate: '20261224',
        data_details: '1_0_-1_1_80416_61.94_10.89_10.56_11.23_S#3_1388_3_1_345474_57.1_6.05_5.89_6.21_S#9_1373_2_1_693087_49.5_-1.2_3.41_3.64_B'
      })
    )!
    expect(r.statDate).toBe('20261224')
    expect(r.augments.map((a) => a.id)).toEqual([1388, 1373])
    expect(r.augments[0]).toMatchObject({ rarity: 'kPrismatic', games: 345474, grade: 'S' })
    expect(r.augments[0].winRate).toBeCloseTo(0.571)
    expect(r.augments[1].lift).toBeCloseTo(-0.012)
  })

  it('空结果返回 null', () => {
    expect(parseHexHeroAugments({ code: 0, data: { result: '' } })).toBeNull()
    expect(parseHexHeroRank({ code: 0, data: null })).toBeNull()
  })

  it('英雄版本榜', () => {
    const r = parseHexHeroRank(wrap({ dtstatdate: '20261224', datadetails: '1_157_S_58.9_4919449_1.16_3048' }))!
    expect(r.heroes[0]).toMatchObject({ championId: 157, rank: 1, grade: 'S' })
    expect(r.heroes[0].winRate).toBeCloseTo(0.589)
    expect(r.heroes[0].pickRate).toBeCloseTo(0.0116)
  })
})

import { mergeHexAugments } from './hextech-rank'

describe('1.6.57 日榜 + 版本数据合并', () => {
  const hex = {
    statDate: '20261224',
    augments: [
      { id: 1, rank: 1, rarity: 'kGold' as const, games: 1000, winRate: 0.56, lift: 0.04, grade: 'S' },
      { id: 9, rank: 2, rarity: 'kSilver' as const, games: 500, winRate: 0.5, lift: -0.01, grade: 'B' }
    ]
  }
  it('日榜有的补胜率，日榜没有的排后面', () => {
    const base = {
      championId: 7,
      statDate: '20261223',
      augments: [{ id: 1, rank: 1, tier: 0, pickRate: 0.2, rarity: null }],
      v: 3
    }
    const r = mergeHexAugments(base, hex, 7, '16.24')!
    expect(r.patch).toBe('16.24')
    expect(r.statDate).toBe('20261223')
    expect(r.augments[0]).toMatchObject({ id: 1, pickRate: 0.2, winRate: 0.56, rarity: 'kGold' })
    expect(r.augments[1]).toMatchObject({ id: 9, tier: 2, pickRate: 0 })
  })
  it('日榜拿不到时只用版本数据；版本数据为空时原样返回', () => {
    expect(mergeHexAugments(null, hex, 7)!.augments).toHaveLength(2)
    expect(mergeHexAugments(null, null, 7)).toBeNull()
  })
})
