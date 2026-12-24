import { describe, expect, it } from 'vitest'

import {
  buildOverlayLineup,
  carryHeroIds,
  lineupTraits,
  scoreLineupsCombined,
  tempoCard,
  tempoLabelFromLevel,
  transitionRoutes
} from './lineup-insights'
import type { TftChess, TftEquip, TftLineup, TftLineupHero } from './tencent-data'

const hero = (heroId: string, equipment: string[] = []): TftLineupHero => ({
  heroId,
  equipment,
  star: 1,
  location: ''
})

const lineup = (id: string, heroes: TftLineupHero[], extra: Partial<TftLineup> = {}): TftLineup =>
  ({
    id,
    name: `阵容${id}`,
    quality: 'S',
    season: '',
    version: '',
    updatedAt: '',
    needLevel: 8,
    heroes,
    coreHeroIds: [],
    equipmentInfo: '',
    hexInfo: '',
    earlyRound: '',
    midRound: '',
    author: '',
    earlyHeroes: [],
    midHeroes: [],
    needLevelEarly: null,
    needLevelMid: null,
    earlyInfo: '',
    dTimeInfo: '',
    locationInfo: '',
    hexRecommend: [],
    hexReplace: [],
    ...extra
  }) as TftLineup

const chess = (heroId: string, cost: number, raceIds: string[] = []): TftChess => ({
  chessId: heroId,
  heroId,
  name: heroId.toUpperCase(),
  title: '',
  cost,
  image: `${heroId}.png`,
  races: '',
  jobs: '',
  raceIds,
  jobIds: [],
  skillName: '',
  skillIntroduce: ''
})

const equip = (id: string, type: string, extra: Partial<TftEquip> = {}): TftEquip => ({
  id,
  key: id,
  name: `装备${id}`,
  type,
  effect: '',
  image: `${id}.png`,
  formula: [],
  ...extra
})

describe('scoreLineupsCombined', () => {
  const A = lineup('A', [hero('a'), hero('b'), hero('c', ['IE'])])
  const B = lineup('B', [hero('a'), hero('d', ['BT'])], { quality: 'SS' })
  const C = lineup('C', [hero('x'), hero('y', ['IE'])])
  const equips = [equip('IE', '2'), equip('BT', '2')]
  const ch = [chess('a', 1), chess('b', 2), chess('c', 4), chess('d', 3)]

  it('adds champion and item scores', () => {
    const r = scoreLineupsCombined([A, B, C], { owned: ['a', 'b'], items: ['IE'] }, equips, ch)
    expect(r.map((x) => x.lineup.id)).toEqual(['A', 'B', 'C'])
    expect(r[0].championScore).toBe(2)
    expect(r[0].itemScore).toBe(1)
    expect(r[0].score).toBe(2.8)
    expect(r[0].matchedHeroes.sort()).toEqual(['a', 'b'])
    expect(r[0].itemMatches[0]).toMatchObject({ equipId: 'IE', heroId: 'c' })
    // C 只命中装备
    expect(r[2].championScore).toBe(0)
    expect(r[2].score).toBe(0.8)
  })

  it('matches lineup equipment written as englishName keys', () => {
    const K = lineup('K', [hero('a', ['DA_IE'])])
    const eq = [equip('101', '2', { key: 'DA_IE' })]
    const r = scoreLineupsCombined([K], { owned: [], items: ['101'] }, eq, ch)
    expect(r[0].itemMatches[0]).toMatchObject({ equipId: '101', heroId: 'a', kind: 'exact' })
  })

  it('respects custom weights and empty picks', () => {
    expect(scoreLineupsCombined([A], { owned: [], items: [] }, equips, ch)).toEqual([])
    const r = scoreLineupsCombined([A, C], { owned: [], items: ['IE'] }, equips, ch, {
      champion: 1,
      item: 2
    })
    expect(r.every((x) => x.score === 2)).toBe(true)
  })

  it('prefers lineups matching both sides on ties', () => {
    const D = lineup('D', [hero('a', ['BT'])], { quality: 'B' })
    const E = lineup('E', [hero('a'), hero('b')], { quality: 'SS' })
    const r = scoreLineupsCombined([E, D], { owned: ['a'], items: ['BT'] }, equips, ch, {
      champion: 1,
      item: 1
    })
    expect(r[0].lineup.id).toBe('D')
  })
})

describe('transitionRoutes', () => {
  const base = lineup(
    '1',
    ['a', 'b', 'c', 'd', 'e'].map((h) => hero(h))
  )
  const near = lineup(
    '2',
    ['a', 'b', 'c', 'd', 'x'].map((h) => hero(h))
  )
  const nearer = lineup(
    '3',
    ['a', 'b', 'c', 'd', 'e', 'z'].map((h) => hero(h))
  )
  const far = lineup(
    '4',
    ['a', 'b', 'c', 'y'].map((h) => hero(h))
  )

  it('lists lineups sharing >= 4 heroes sorted by overlap', () => {
    const r = transitionRoutes(base, [base, near, nearer, far])
    expect(r.map((x) => x.lineup.id)).toEqual(['3', '2'])
    expect(r[0].shared).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('matches across id spellings and honours minShared', () => {
    const tencent = lineup(
      '5',
      ['DA_Ahri19', 'b', 'c', 'q'].map((h) => hero(h))
    )
    const mine = lineup(
      '6',
      ['TFT19_Ahri', 'b', 'c', 'w'].map((h) => hero(h))
    )
    expect(transitionRoutes(tencent, [mine], 3)[0].shared).toEqual(['DA_Ahri19', 'b', 'c'])
    expect(transitionRoutes(tencent, [mine])).toEqual([])
  })
})

describe('tempoCard', () => {
  it('extracts labels from the author text', () => {
    expect(tempoCard(lineup('1', [], { dTimeInfo: '3-2升6后卡6级慢D，保持50金币' })).label).toBe(
      '慢 D'
    )
    expect(tempoCard(lineup('1', [], { dTimeInfo: '存钱上9转3-5真伤九五' })).label).toBe('9 五')
    expect(tempoCard(lineup('1', [], { dTimeInfo: '速7挂4钢，上8D2星阿狸' })).label).toBe('速 7')
    expect(tempoCard(lineup('1', [], { dTimeInfo: '4-2升8D2星约里克' })).label).toBe('4-2 上 8')
    expect(tempoCard(lineup('1', [], { dTimeInfo: '8人口搜两星天使' })).label).toBe('8 级 D')
    const c = tempoCard(lineup('1', [], { dTimeInfo: '正常一路连败到4-1，存钱上9转九五' }))
    expect(c.source).toBe('text')
    expect(c.tags).toContain('连败运营')
    expect(c.tags).not.toContain('上 9')
  })

  it('falls back to the final level when the text has no tempo', () => {
    const c = tempoCard(
      lineup('1', [], {
        needLevel: 8,
        needLevelEarly: 5,
        needLevelMid: 7,
        earlyRound: '2-3',
        dTimeInfo: '前期不搜牌'
      })
    )
    expect(c.label).toBe('速 8')
    expect(c.source).toBe('level')
    expect(c.levels.map((l) => l.level)).toEqual([5, 7, 8])
    expect(tempoCard(lineup('1', [], { needLevel: null })).source).toBe('none')
    expect(tempoLabelFromLevel(9)).toBe('上 9 成型')
    expect(tempoLabelFromLevel(7)).toBe('7 级 D')
    expect(tempoLabelFromLevel(null)).toBe('')
  })
})

describe('carry & overlay snapshot', () => {
  const l = lineup('1', [hero('a'), hero('b', ['X', 'Y', 'Z']), hero('c', ['X'])], {
    coreHeroIds: ['a']
  })

  it('marks 3-star core and 3-item heroes as carries', () => {
    expect([...carryHeroIds(l)].sort()).toEqual(['a', 'b'])
  })

  it('builds a self-contained overlay snapshot', () => {
    const ch = new Map([chess('a', 1), chess('b', 4), chess('c', 2)].map((c) => [c.heroId, c]))
    const eq = new Map([equip('X', '2')].map((e) => [e.key, e]))
    const o = buildOverlayLineup(l, ch, eq, 1)
    // 1.6.42：带装多的主C 排最前（小窗散件按这个顺序优先）
    expect(o.heroes.map((h) => h.heroId)).toEqual(['b', 'a', 'c'])
    expect(o.heroes[0]).toMatchObject({ name: 'B', cost: 4, carry: true })
    expect(o.heroes[0].items[0]).toMatchObject({ name: '装备X', image: 'X.png', key: 'X' })
    expect(o.heroes[0].items[1]).toMatchObject({ name: 'Y', image: '' })
    expect(o.steps?.length).toBe(5)
    expect(o.savedAt).toBe(1)
    expect(o.tempo).toBe('速 8')
  })
})

describe('lineupTraits', () => {
  it('counts unique heroes per trait and finds the active tier', () => {
    const l = lineup('1', [hero('a'), hero('a'), hero('b'), hero('c')])
    const ch = new Map(
      [chess('a', 1, ['T1']), chess('b', 2, ['T1', 'T2']), chess('c', 3, ['T1'])].map((c) => [
        c.heroId,
        c
      ])
    )
    const traits = [
      { id: 'T1', name: '甲', image: '', levels: [{ count: 2 }, { count: 4 }] },
      { id: '9', traitKey: 'T2', name: '乙', image: '', levels: [{ count: 2 }] }
    ]
    const r = lineupTraits(l, ch, traits)
    expect(r[0]).toMatchObject({ id: 'T1', count: 3, active: 2, next: 4 })
    expect(r[1]).toMatchObject({ id: 'T2', name: '乙', count: 1, active: 0, next: 2 })
  })
})
