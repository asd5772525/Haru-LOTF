import { describe, expect, it } from 'vitest'

import { quickQueuesFromGameQueues } from './hub'
import { REGION_KEYS, REGION_THEMES, championRegion, dailyRegion, pickRegion } from './hub-regions'

const NOW = new Date(2026, 11, 27, 20, 0, 0).getTime()

describe('1.6.69 hub regions', () => {
  it('champion → region, pick order', () => {
    expect(championRegion(103)).toBe('ionia')
    expect(championRegion(55)).toBe('noxus')
    expect(championRegion(22)).toBe('freljord')
    expect(championRegion(99999)).toBeNull()
    expect(pickRegion({ manual: 'void', championId: 103, now: NOW })).toBe('void')
    expect(pickRegion({ manual: 'auto', championId: 103, now: NOW })).toBe('ionia')
    expect(pickRegion({ championId: 0, last: 'zaun', now: NOW })).toBe('zaun')
    expect(pickRegion({ now: NOW })).toBe('runeterra')
    expect(dailyRegion(NOW)).toBe(dailyRegion(NOW + 3600_000))
  })

  it('every theme has its words', () => {
    for (const k of REGION_KEYS) {
      expect(REGION_THEMES[k].key).toBe(k)
      expect(REGION_THEMES[k].words.start.length).toBeLessThanOrEqual(6)
    }
  })
})

describe('1.6.71 quick queues from available queues', () => {
  const A = 'Available'
  const qs = [
    {
      id: 65,
      name: '极地大乱斗',
      gameMode: 'ARAM',
      mapId: 12,
      queueAvailability: 'PlatformDisabled'
    },
    {
      id: 450,
      name: '极地大乱斗',
      gameMode: 'ARAM',
      mapId: 12,
      queueAvailability: A,
      category: 'PvP'
    },
    {
      id: 2400,
      name: '海克斯大乱斗',
      gameMode: 'KIWI',
      mapId: 12,
      queueAvailability: A,
      category: 'PvP'
    },
    { id: 4, name: '单双排位', type: 'RANKED_SOLO_5x5', queueAvailability: 'PlatformDisabled' },
    { id: 420, name: '单双排位', type: 'RANKED_SOLO_5x5', queueAvailability: A, isRanked: true },
    { id: 440, name: '灵活排位', type: 'RANKED_FLEX_SR', queueAvailability: A, isRanked: true },
    {
      id: 490,
      name: '快速匹配',
      type: 'NORMAL',
      gameMode: 'CLASSIC',
      mapId: 11,
      queueAvailability: A
    },
    {
      id: 430,
      name: '自选模式',
      type: 'NORMAL',
      gameMode: 'CLASSIC',
      mapId: 11,
      queueAvailability: A
    },
    {
      id: 830,
      name: '人机',
      type: 'BOT',
      gameMode: 'CLASSIC',
      mapId: 11,
      queueAvailability: A,
      category: 'VersusAi'
    }
  ]
  it('only picks available, current queues', () => {
    const r = Object.fromEntries(quickQueuesFromGameQueues(qs, null).map((x) => [x.key, x.queueId]))
    expect(r).toEqual({ kiwi: 2400, aram: 450, normal: 490, solo: 420, flex: 440 })
  })
  it('respects eligibility', () => {
    const r = quickQueuesFromGameQueues(qs, new Set([2400, 450]))
    expect(r.map((x) => x.key)).toEqual(['kiwi', 'aram'])
  })
})

// 1.6.79
describe('1.6.79 无归属 / 角饰 / 氛围', () => {
  it('无阵营英雄归符文之地', () => {
    expect(championRegion(266)).toBe('runeterra')
    expect(championRegion(1)).toBe('runeterra')
  })
})
