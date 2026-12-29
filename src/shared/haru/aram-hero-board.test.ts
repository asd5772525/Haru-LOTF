import { describe, expect, it } from 'vitest'

import {
  buildBoardRows,
  champSelectPins,
  championClassTags,
  darkHorses,
  isLowSample,
  lowSampleThreshold,
  matchesClass,
  ownedChampionIds,
  pinRows,
  previousRankMap,
  previousVersionOf,
  quickViewOf,
  rankChange,
  summarizeMyAramRecord,
  tierOfRankShare,
  topPicks,
  winRateGap
} from './aram-hero-board'

const op = (id: number, rank: number, wr: number, pr: number, prev?: number | null) => ({
  id,
  average_stats: {
    rank,
    tier: rank <= 2 ? 1 : 2,
    win_rate: wr,
    pick_rate: pr,
    tier_data: { rank_prev_patch: prev }
  }
})

describe('1.6.60：英雄榜 国服 / 全球', () => {
  const opgg = [op(1, 2, 0.52, 0.05), op(2, 1, 0.55, 0.06), op(3, 3, 0.5, 0.04)]
  const tencent = [
    { championId: 2, rank: 2, winRate: 0.51, pickRate: 0.03 },
    { championId: 1, rank: 1, winRate: 0.56, pickRate: 0.04 }
  ]
  it('默认国服，另一边胜率作对照', () => {
    const { source, rows } = buildBoardRows('tencent', opgg, tencent)
    expect(source).toBe('tencent')
    expect(rows.map((r) => r.id)).toEqual([1, 2])
    expect(rows[0]).toMatchObject({ winRate: 0.56, altWinRate: 0.52, tier: 3 })
  })
  it('国服没数据退回 OP.GG', () => {
    const { source, rows } = buildBoardRows('tencent', opgg, [])
    expect(source).toBe('opgg')
    expect(rows.map((r) => r.id)).toEqual([2, 1, 3])
    expect(rows[2].altWinRate).toBeNull()
  })
  it('选 OP.GG 时用 OP.GG', () => {
    expect(buildBoardRows('opgg', opgg, tencent).rows[0]).toMatchObject({ id: 2, altWinRate: 0.51 })
  })
  it('胜率差标记', () => {
    expect(winRateGap(0.56, 0.52)).toBeCloseTo(0.04)
    expect(winRateGap(0.52, 0.51)).toBeNull()
    expect(winRateGap(0.5, null)).toBeNull()
  })
  it('五等分梯队', () => {
    expect(tierOfRankShare(1, 100)).toBe(1)
    expect(tierOfRankShare(21, 100)).toBe(2)
    expect(tierOfRankShare(100, 100)).toBe(5)
    expect(tierOfRankShare(0, 100)).toBeNull()
  })
})

describe('1.6.60：名次变化', () => {
  it('↑ ↓ 持平 NEW', () => {
    expect(rankChange(3, 6)).toEqual({ kind: 'up', n: 3 })
    expect(rankChange(5, 3)).toEqual({ kind: 'down', n: 2 })
    expect(rankChange(4, 4)).toEqual({ kind: 'same', n: 0 })
    expect(rankChange(4, null)).toEqual({ kind: 'new' })
    expect(rankChange(4, undefined)).toBeNull()
  })
  it('优先用 rank_prev_patch', () => {
    const cur = [1, 2, 3, 4, 5, 6].map((i) => op(i, i, 0.5, 0.05, 7 - i))
    const m = previousRankMap(cur, [op(1, 99, 0.5, 0.05)])!
    expect(m.get(1)).toBe(6)
  })
  it('没有字段时用上个版本的榜', () => {
    const cur = [op(1, 1, 0.5, 0.05), op(2, 2, 0.5, 0.05)]
    const m = previousRankMap(cur, [op(1, 4, 0.5, 0.05)])!
    expect(m.get(1)).toBe(4)
    expect(m.has(2)).toBe(false)
    expect(previousRankMap(cur, null)).toBeNull()
  })
  it('上一个版本', () => {
    expect(previousVersionOf(['16.24', '16.23'], '16.24')).toBe('16.23')
    expect(previousVersionOf(['16.24', '16.23'], '16.23')).toBeNull()
    expect(previousVersionOf(['16.24'], null)).toBeNull()
  })
})

describe('1.6.60：定位 / 英雄池 / 战绩 / 选人', () => {
  it('定位标签', () => {
    expect(championClassTags(['fighter', 'tank', 'mage']).map((t) => t.label)).toEqual([
      '战士',
      '坦克'
    ])
    expect(championClassTags(['unknown'])).toEqual([])
    expect(matchesClass(['Mage'], 'mage')).toBe(true)
    expect(matchesClass(['tank'], 'mage')).toBe(false)
    expect(matchesClass([], null)).toBe(true)
  })
  it('已拥有 / 租用 / 周免算能用', () => {
    const s = ownedChampionIds([
      { id: 1, ownership: { owned: true } },
      { id: 2, ownership: { owned: false, rental: { rented: true } } },
      { id: 3, freeToPlay: true, ownership: { owned: false } },
      { id: 4, ownership: { owned: false } }
    ])
    expect([...s]).toEqual([1, 2, 3])
  })
  it('只数大乱斗、去重、不算重开局', () => {
    const g = (gameId: number, mode: string, champ: number, win: boolean, dur = 1200) => ({
      gameId,
      gameMode: mode,
      gameDuration: dur,
      participantIdentities: [{ participantId: 1, player: { puuid: 'me' } }],
      participants: [{ participantId: 1, championId: champ, stats: { win } }]
    })
    const m = summarizeMyAramRecord(
      [
        g(1, 'ARAM', 10, true),
        g(1, 'ARAM', 10, true),
        g(2, 'KIWI', 10, false),
        g(3, 'CLASSIC', 10, true),
        g(4, 'ARAM', 11, true, 200)
      ],
      'me'
    )
    expect(m.get(10)).toEqual({ games: 2, wins: 1 })
    expect(m.has(11)).toBe(false)
  })
  it('选人置顶', () => {
    const pins = champSelectPins(5, [{ championId: 7 }, { championId: 5 }, { championId: 0 }])
    expect(pins).toEqual([5, 7])
    expect(pinRows([{ id: 1 }, { id: 7 }, { id: 5 }], pins).map((r) => r.id)).toEqual([5, 7, 1])
    expect(pinRows([{ id: 1 }], [])).toEqual([{ id: 1 }])
  })
})

describe('1.6.60：样本少 / 本版前五', () => {
  it('按中位数比例算阈值', () => {
    const th = lowSampleThreshold([0.05, 0.04, 0.06, 0.001])
    expect(th).toBeCloseTo(0.045 * 0.3)
    expect(isLowSample(0.001, th)).toBe(true)
    expect(isLowSample(0.05, th)).toBe(false)
    expect(isLowSample(null, th)).toBe(false)
  })
  it('前五去掉样本少的', () => {
    const rows = [
      { rank: 1, pickRate: 0.001 },
      { rank: 2, pickRate: 0.05 },
      { rank: 3, pickRate: 0.05 }
    ]
    expect(topPicks(rows, 0.01, 5).map((r) => r.rank)).toEqual([2, 3])
  })
})

describe('1.6.60：行内速览', () => {
  it('前 3 个有评级的海克斯 + 核心三件套', () => {
    const v = quickViewOf({
      championId: 1,
      statDate: null,
      augments: [
        { id: 11, tier: 0, pickRate: 0, rank: 1, rarity: null },
        { id: 12, tier: 1, pickRate: 0, rank: 2, rarity: null },
        { id: 13, tier: 1, pickRate: 0, rank: 3, rarity: null },
        { id: 14, tier: 2, pickRate: 0, rank: 4, rarity: null }
      ],
      build: {
        shoes: [],
        cores: [{ ids: [1, 2, 3, 4], pickRate: 0, winRate: 0 }],
        items: [],
        full: []
      }
    })
    expect(v).toEqual({
      augments: [
        { id: 11, tier: 'S' },
        { id: 12, tier: 'A' },
        { id: 13, tier: 'A' }
      ],
      items: [1, 2, 3]
    })
  })
  it('没有核心套时用非鞋单件；什么都没有为 null', () => {
    const v = quickViewOf(
      {
        championId: 1,
        statDate: null,
        augments: [{ id: 11, tier: 5, pickRate: 0, rank: 1, rarity: null }],
        build: {
          shoes: [],
          cores: [],
          items: [
            { id: 3020, pickRate: 0, winRate: 0 },
            { id: 3089, pickRate: 0, winRate: 0 }
          ],
          full: []
        }
      },
      (id) => id === 3020
    )
    expect(v).toEqual({ augments: [], items: [3089] })
    expect(quickViewOf({ championId: 1, statDate: null, augments: [] })).toBeNull()
  })
})

describe('1.6.86 冷门黑马', () => {
  it('只挑登场率不高于中位数且样本够的，按胜率排', () => {
    const rows = [
      { id: 1, winRate: 0.6, pickRate: 0.05 },
      { id: 2, winRate: 0.58, pickRate: 0.01 },
      { id: 3, winRate: 0.55, pickRate: 0.012 },
      { id: 4, winRate: 0.7, pickRate: 0.001 },
      { id: 5, winRate: 0.5, pickRate: 0.03 }
    ]
    expect(darkHorses(rows, 0.005, 8).map((r) => r.id)).toEqual([2, 3])
    expect(darkHorses([], 0.005)).toEqual([])
  })
})
