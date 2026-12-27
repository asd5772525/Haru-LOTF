import { describe, expect, it } from 'vitest'

import { aramHeroVerdict, benchSwapSuggestion, parseAramHeroRank, recentStatDates } from './aram-hero-rank'
import fixture from './fixture-aram-hero-rank.json'

describe('aram hero rank', () => {
  it('parses heroes from 掌盟 response', () => {
    const r = parseAramHeroRank(fixture, '20261210')!
    expect(r.heroes.length).toBe(5)
    expect(r.heroes[0]).toEqual({ championId: 4, rank: 1, winRate: 0.564, pickRate: 0.1187 })
    expect(r.heroes.at(-1)!.championId).toBe(83)
  })

  it('returns null on bad payload', () => {
    expect(parseAramHeroRank({ code: 1 }, 'x')).toBeNull()
    expect(parseAramHeroRank({ code: 0, data: { _fieldValues: { a: '{}' } } }, 'x')).toBeNull()
  })

  it('classifies by quartile', () => {
    expect(aramHeroVerdict(1, 173)).toBe('recommended')
    expect(aramHeroVerdict(44, 173)).toBe('recommended')
    expect(aramHeroVerdict(45, 173)).toBe('neutral')
    expect(aramHeroVerdict(130, 173)).toBe('avoid')
    expect(aramHeroVerdict(0, 0)).toBe('neutral')
  })

  it('gives Beijing dates starting yesterday', () => {
    expect(recentStatDates(new Date('2026-12-11T15:30:00Z'), 2)).toEqual(['20261210', '20261209'])
    expect(recentStatDates(new Date('2026-12-11T17:00:00Z'), 1)).toEqual(['20261211'])
  })
})

describe('1.6.65 bench swap suggestion', () => {
  it('suggests only on a clear gap', () => {
    const ranks = new Map<number, { rank: number; winRate: number }>()
    for (let i = 1; i <= 100; i++) ranks.set(i, { rank: i, winRate: 0.6 - i / 1000 })
    // 手上第 60，替补有第 3 → 建议
    expect(benchSwapSuggestion(60, [50, 3, 90], ranks)).toMatchObject({ championId: 3, rank: 3, currentRank: 60 })
    // 手上第 8，替补第 3：差距小于 10 → 不劝
    expect(benchSwapSuggestion(8, [3], ranks)).toBeNull()
    // 手上第 40（中游），替补第 30（也中游）→ 不劝
    expect(benchSwapSuggestion(40, [30], ranks)).toBeNull()
    // 手上「慎」第 90，替补第 60 中游 → 建议
    expect(benchSwapSuggestion(90, [60], ranks)?.championId).toBe(60)
    // 没有排名数据
    expect(benchSwapSuggestion(1, [2], new Map())).toBeNull()
    expect(benchSwapSuggestion(1, [], ranks)).toBeNull()
  })
})
