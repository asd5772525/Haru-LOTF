import { describe, expect, it } from 'vitest'

import {
  type TftChess,
  type TftEquip,
  type TftLineup,
  countDistinctByCost,
  craftableFromComponents,
  heroAugmentHeroId,
  heroAugments,
  heroItemStats,
  lineupsWithHero,
  parseBoardLocation,
  parseChess,
  parseEquips,
  parseHexes,
  parseLineups,
  parseLooseJson,
  parseTraits,
  radiantBaseMap,
  scoreLineupsByItems,
  scoreLineupsByOwned
} from './tencent-data'

const chessRaw = {
  version: '16.24',
  season: '2026.S19',
  data: [
    {
      chessId: '1',
      name: 'da_19_ahri.png',
      displayName: '阿狸',
      hero_EN_name: 'DA_19_Ahri',
      price: '4',
      raceIds: 'A,B',
      jobIds: 'C',
      races: 'K/DA',
      jobs: '编舞师'
    },
    {
      chessId: '2',
      name: 'x.png',
      displayName: '内瑟斯',
      hero_EN_name: 'DA_Nasus19',
      price: '2',
      raceIds: '',
      jobIds: ''
    },
    {
      chessId: '3',
      name: 'y.png',
      displayName: '纳什男爵',
      hero_EN_name: 'DA_BaronNashor19',
      price: '7'
    },
    {
      chessId: '4',
      name: 'z.png',
      displayName: '砂槌',
      hero_EN_name: 'DA_OceanSong19_Maracas',
      price: '0'
    }
  ]
}

describe('tencent tft data', () => {
  it('parses loose json with raw newlines in strings', () => {
    expect(parseLooseJson('{"a":"x\ny"}')).toEqual({ a: 'x y' })
  })

  it('parses champions and counts shop pool by cost', () => {
    const chess = parseChess(chessRaw)
    expect(chess).toHaveLength(4)
    expect(chess[0]).toMatchObject({ heroId: 'DA_19_Ahri', cost: 4, raceIds: ['A', 'B'] })
    expect(chess[0].image).toContain('game.gtimg.cn')
    expect(countDistinctByCost(chess)).toEqual({ 1: 0, 2: 1, 3: 0, 4: 1, 5: 0 })
  })

  it('parses traits with level text cleaned of html', () => {
    const t = parseTraits(
      {
        data: [
          {
            jobId: '9',
            name: '法师',
            introduce: 'a<br>b',
            level: { '4': '<row>(4) 18% %i:scaleAP%</row>', '2': '(2) 12%' }
          }
        ]
      },
      'job'
    )
    expect(t[0].introduce).toBe('a\nb')
    expect(t[0].levels.map((l) => l.count)).toEqual([2, 4])
    expect(t[0].levels[1].text).toBe('(4) 18%')
  })

  it('parses equipment formulas', () => {
    const e = parseEquips({
      data: [
        {
          equipId: '1',
          englishName: 'DA_Bloodthirster',
          name: '饮血剑',
          formula: 'DA_Component_BFSword,DA_Component_NegatronCloak',
          isShow: '1'
        },
        { equipId: '2', name: 'hidden', isShow: '0' }
      ]
    })
    expect(e).toHaveLength(1)
    expect(e[0].formula).toEqual(['DA_Component_BFSword', 'DA_Component_NegatronCloak'])
  })

  it('parses lineups, skips pets and broken entries, sorts by quality', () => {
    const detail = (name: string) =>
      JSON.stringify({
        line_name: name,
        needLevel: 8,
        level_3_heros: 'DA_Jax19',
        needLevel_early: 5,
        needLevel_middle: '7',
        early_info: '前期思路',
        hexbuff: { recomm: 'DA_A, DA_B', replace: '' },
        y21_early_heros: [{ chess_type: 'hero', hero_id: 'DA_Kennen19', location: '1,2' }],
        y21_metaphase_heros: [
          { chess_type: 'hero', hero_id: 'DA_Leona19', equipment_id: 'DA_C', location: '1,1' }
        ],
        equipment_info: '装备\n说明',
        hero_location: [
          {
            chess_type: 'hero',
            hero_id: 'DA_Jax19',
            equipment_id: 'DA_A,DA_B',
            numStar: 3,
            location: '2,5'
          },
          { chess_type: 'pet', hero_id: '', chess_id: 'DA_Pet' }
        ]
      }).replace('\\n', '\n')
    const lineups = parseLineups({
      lineup_list: [
        { id: '1', quality: 'A', detail: detail('乙'), update_time: '2026-12-10' },
        {
          id: '2',
          quality: 'S',
          detail: detail('甲'),
          update_time: '2026-12-09',
          lineupauthor_data: '{"name":"作者"}'
        },
        { id: '3', quality: 'S', detail: '{broken' }
      ]
    })
    expect(lineups.map((l) => l.name)).toEqual(['甲', '乙'])
    expect(lineups[0].heroes).toEqual([
      { heroId: 'DA_Jax19', equipment: ['DA_A', 'DA_B'], star: 3, location: '2,5' }
    ])
    expect(lineups[0].author).toBe('作者')
    expect(lineups[0].coreHeroIds).toEqual(['DA_Jax19'])
    expect(lineups[0].earlyHeroes.map((h) => h.heroId)).toEqual(['DA_Kennen19'])
    expect(lineups[0].midHeroes[0]).toEqual({
      heroId: 'DA_Leona19',
      equipment: ['DA_C'],
      star: 1,
      location: '1,1'
    })
    expect(lineups[0].needLevelEarly).toBe(5)
    expect(lineups[0].needLevelMid).toBe(7)
    expect(lineups[0].earlyInfo).toBe('前期思路')
    expect(lineups[0].hexRecommend).toEqual(['DA_A', 'DA_B'])
    expect(lineups[0].hexReplace).toEqual([])
  })

  it('parses augments from object map', () => {
    const h = parseHexes({
      data: {
        '1': {
          augments: 'DA_X',
          name: '贷款',
          type: '2',
          imgUrl: 'u',
          description: '<b>24</b>金币',
          isShow: '1'
        },
        '2': { augments: 'DA_Y', isShow: '0' }
      }
    })
    expect(h).toEqual([{ key: 'DA_X', name: '贷款', image: 'u', description: '24金币', tier: 2 }])
  })

  it('parses board locations', () => {
    expect(parseBoardLocation('2,5')).toEqual({ row: 2, col: 5 })
    expect(parseBoardLocation('5,1')).toBeNull()
    expect(parseBoardLocation('')).toBeNull()
  })
})

describe('hero lookups', () => {
  const mk = (id: string, heroes: [string, string[]][]) => ({
    id,
    name: id,
    quality: 'S',
    season: '',
    version: '',
    updatedAt: '',
    needLevel: null,
    heroes: heroes.map(([heroId, equipment]) => ({ heroId, equipment, star: 1, location: '' })),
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
    hexReplace: []
  })
  const lineups = [
    mk('a', [
      ['Jax', ['X', 'Y', 'Z']],
      ['Ahri', []]
    ]),
    mk('b', [['Jax', ['X', 'Y', 'W']]]),
    mk('c', [['Ahri', ['Q']]])
  ]

  it('counts items carried by a hero', () => {
    const s = heroItemStats(lineups, 'Jax')
    expect(s.carried).toBe(2)
    expect(s.items.slice(0, 2)).toEqual([
      { key: 'X', count: 2 },
      { key: 'Y', count: 2 }
    ])
    expect(heroItemStats(lineups, 'Nobody')).toEqual({ carried: 0, items: [] })
  })

  it('filters lineups by hero', () => {
    expect(lineupsWithHero(lineups, 'Ahri').map((l) => l.id)).toEqual(['a', 'c'])
  })
})

describe('scoreLineupsByOwned', () => {
  const hero = (heroId: string) => ({ heroId, equipment: [], star: 1, location: '' })
  const lineup = (id: string, quality: string, early: string[], mid: string[], fin: string[]) =>
    ({
      id,
      name: id,
      quality,
      heroes: fin.map(hero),
      earlyHeroes: early.map(hero),
      midHeroes: mid.map(hero)
    }) as any

  it('ranks by best stage overlap, then by quality', () => {
    const list = [
      lineup('a', 'A', ['x', 'y'], ['x'], ['z']),
      lineup('b', 'S', ['x'], ['q'], ['w']),
      lineup('c', 'S', ['m'], ['n'], ['o'])
    ]
    const r = scoreLineupsByOwned(list, ['x', 'y'])
    expect(r.map((x) => x.lineup.id)).toEqual(['a', 'b'])
    expect(r[0].stage).toBe('early')
    expect(r[0].matched.sort()).toEqual(['x', 'y'])
    expect(scoreLineupsByOwned(list, [])).toEqual([])
  })
})

describe('hero augments', () => {
  it('maps augment key to hero', () => {
    expect(heroAugmentHeroId('DA_Annie19_HeroAugment')).toBe('DA_Annie19')
    expect(heroAugmentHeroId('DA_HeroicGrabBag')).toBeNull()
    const list = heroAugments([
      { key: 'DA_Kennen19_HeroAugment', name: 'k', image: '', description: '', tier: 1 },
      { key: 'DA_AdvancedLoan', name: 'l', image: '', description: '', tier: 2 }
    ])
    expect(list.map((x) => x.heroId)).toEqual(['DA_Kennen19'])
  })
})

describe('item-based lineup recommend', () => {
  const eq = (id: string, name: string, type: string, extra: Partial<TftEquip> = {}): TftEquip => ({
    id,
    key: id,
    name,
    type,
    effect: '',
    image: '',
    formula: [],
    ...extra
  })
  const equips = [
    eq('c1', '暴风大剑', '1'),
    eq('c2', '反曲之弓', '1'),
    eq('i1', '巨人杀手', '2', { formula: ['c1', 'c2'] }),
    eq('i2', '无尽之刃', '2', { formula: ['c1', 'c1'] }),
    eq('r1', '光明版巨人杀手', '3'),
    eq('m1', '爵士乐纹章', '5', { traitId: 'DA_Jazz19' })
  ]
  const chess = [
    { heroId: 'h1', raceIds: ['DA_Jazz19'], jobIds: [] },
    { heroId: 'h2', raceIds: [], jobIds: ['X'] }
  ] as unknown as TftChess[]
  const lineup = (id: string, heroes: { heroId: string; equipment: string[] }[]) =>
    ({
      id,
      name: id,
      quality: 'S',
      heroes: heroes.map((h) => ({ ...h, star: 1, location: '' }))
    }) as unknown as TftLineup

  it('crafts from components', () => {
    expect(craftableFromComponents(equips, ['c1', 'c2']).map((e) => e.id)).toEqual(['i1'])
    expect(craftableFromComponents(equips, ['c1', 'c1']).map((e) => e.id)).toEqual(['i2'])
    expect(radiantBaseMap(equips).get('r1')).toBe('i1')
  })

  it('scores lineups by items, radiant and emblem', () => {
    const ls = [
      lineup('a', [{ heroId: 'h1', equipment: ['i1'] }]),
      lineup('b', [{ heroId: 'h2', equipment: [] }])
    ]
    const r = scoreLineupsByItems(ls, ['r1', 'm1'], equips, chess)
    expect(r.map((x) => x.lineup.id)).toEqual(['a'])
    expect(r[0].matches.map((m) => m.kind).sort()).toEqual(['emblem', 'radiant'])
    expect(r[0].matches.find((m) => m.kind === 'radiant')?.heroId).toBe('h1')
    expect(scoreLineupsByItems(ls, [], equips, chess, ['i1'])[0].matches[0].kind).toBe('craft')
  })
})
