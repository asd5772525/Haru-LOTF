import { describe, expect, it } from 'vitest'

import {
  countDistinctByCost,
  heroItemStats,
  lineupsWithHero,
  parseChess,
  parseEquips,
  parseLineups,
  parseLooseJson,
  parseTraits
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
    author: ''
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
