import { describe, expect, it } from 'vitest'

import { aramHeroTier, rankAramBench } from './aram-bench-overlay'

const heroes = Array.from({ length: 100 }, (_, i) => ({
  championId: i + 1,
  rank: i + 1,
  winRate: 0.6 - i * 0.002,
  pickRate: 0.01
}))

describe('aram bench overlay', () => {
  it('tier 按名次百分位', () => {
    expect(aramHeroTier(1, 100)).toBe('T1')
    expect(aramHeroTier(30, 100)).toBe('T2')
    expect(aramHeroTier(60, 100)).toBe('T3')
    expect(aramHeroTier(85, 100)).toBe('T4')
    expect(aramHeroTier(99, 100)).toBe('T5')
    expect(aramHeroTier(null, 100)).toBeNull()
  })

  it('我 + 替补席按胜率排序，去重，标出我的英雄', () => {
    const r = rankAramBench({ myChampionId: 50, benchChampionIds: [3, 80, 50, 999], heroes })
    expect(r.rows.map((x) => x.championId)).toEqual([3, 50, 80, 999])
    expect(r.rows.find((x) => x.mine)?.championId).toBe(50)
    expect(r.rows[3].winRate).toBeNull()
    expect(r.total).toBe(4)
  })

  it('最多 10 个，我的英雄排不进也保留', () => {
    const bench = Array.from({ length: 12 }, (_, i) => i + 1)
    const r = rankAramBench({ myChampionId: 90, benchChampionIds: bench, heroes })
    expect(r.rows).toHaveLength(10)
    expect(r.rows[9]).toMatchObject({ championId: 90, mine: true })
    expect(r.total).toBe(13)
  })

  it('没选英雄时只有替补席', () => {
    const r = rankAramBench({ myChampionId: 0, benchChampionIds: [2, 1], heroes })
    expect(r.rows.map((x) => x.championId)).toEqual([1, 2])
    expect(r.rows.some((x) => x.mine)).toBe(false)
  })
})
