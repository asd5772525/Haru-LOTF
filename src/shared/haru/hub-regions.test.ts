import { describe, expect, it } from 'vitest'

import type { HubRecentGame, HubRecord } from './hub'
import {
  REGION_KEYS,
  REGION_THEMES,
  championRegion,
  dailyRegion,
  pickRegion,
  regionModule,
  storyLine
} from './hub-regions'

const NOW = new Date(2026, 11, 27, 20, 0, 0).getTime()
const g = (over: Partial<HubRecentGame>): HubRecentGame => ({
  gameId: Math.random(),
  win: true,
  championId: 103,
  mode: 'ARAM',
  kills: 8,
  deaths: 4,
  assists: 12,
  damage: 30000,
  at: NOW - 3600_000,
  duration: 1200,
  multiKill: 2,
  ...over
})
const rec = (games: HubRecentGame[], streak = 0): HubRecord => ({
  games,
  wins: games.filter((x) => x.win).length,
  total: games.length,
  kda: 4,
  streak,
  topChampion: null,
  avgDamage: 30000
})

describe('1.6.69 hub regions', () => {
  it('champion → region, pick order', () => {
    expect(championRegion(103)).toBe('ionia')
    expect(championRegion(55)).toBe('noxus')
    expect(championRegion(22)).toBe('freljord')
    expect(championRegion(99999)).toBeNull()
    expect(pickRegion({ manual: 'void', championId: 103, now: NOW })).toBe('void')
    expect(pickRegion({ manual: 'auto', championId: 103, now: NOW })).toBe('ionia')
    expect(pickRegion({ championId: 0, last: 'zaun', now: NOW })).toBe('zaun')
    expect(REGION_KEYS).toContain(pickRegion({ now: NOW }))
    expect(dailyRegion(NOW)).toBe(dailyRegion(NOW + 3600_000))
  })

  it('every theme lays out all slots inside the 1280×760 stage', () => {
    for (const k of REGION_KEYS) {
      const t = REGION_THEMES[k]
      expect(t.key).toBe(k)
      for (const [slot, b] of Object.entries(t.layout)) {
        if (!b) continue
        expect(b.x, `${k}.${slot}`).toBeGreaterThanOrEqual(0)
        expect(b.y, `${k}.${slot}`).toBeGreaterThanOrEqual(64)
        expect(b.x + b.w, `${k}.${slot}`).toBeLessThanOrEqual(1280)
        expect(b.y + b.h, `${k}.${slot}`).toBeLessThanOrEqual(760)
      }
      expect(t.words.start.length).toBeLessThanOrEqual(6)
    }
  })

  it('modules compute from the record', () => {
    const games = [g({}), g({}), g({ win: false, multiKill: 5 }), g({ at: NOW - 3 * 86400_000 })]
    const r = rec(games, 2)
    const c = regionModule('conquest', r, NOW)
    expect(c.value).toBe('2 胜 1 负')
    expect(c.segments).toEqual({ total: 5, filled: 2 })
    expect(regionModule('campfire', r, NOW).value).toBe('1 小时 0 分')
    expect(regionModule('honor', r, NOW).items?.[0]).toEqual({ label: '五杀', value: '1' })
    expect(regionModule('evolve', r, NOW).value).toBe('3 / 4')
    expect(regionModule('pressure', rec(games, -3), NOW).value).toBe('连败 3')
    for (const k of REGION_KEYS) {
      const m = regionModule(REGION_THEMES[k].module, rec([]), NOW)
      expect(m.progress).toBeGreaterThanOrEqual(0)
      expect(m.progress).toBeLessThanOrEqual(1)
    }
  })

  it('story line', () => {
    const s = storyLine(REGION_THEMES.noxus, rec([g({}), g({}), g({}), g({ win: false })], 3))
    expect(s.head).toBe('战记 · 第2章')
    expect(s.text).toBe('近 4 场 3 胜，已连胜 3 场')
    expect(storyLine(REGION_THEMES.ionia, rec([])).text).toBe('新的篇章即将开始')
  })
})
