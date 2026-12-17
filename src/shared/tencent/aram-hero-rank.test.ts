import { describe, expect, it } from 'vitest'

import { aramHeroVerdict, parseAramHeroRank, recentStatDates } from './aram-hero-rank'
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
