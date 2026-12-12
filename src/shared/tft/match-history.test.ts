import { describe, expect, it } from 'vitest'

import { parseTftMatchHistory, summarizeTftHistory, tftKey } from './match-history'

const me = 'me-puuid'

const game = (id: string, at: number, placement: number, traits: [string, number][]) => ({
  metadata: { match_id: id },
  json: {
    game_datetime: at,
    game_length: 1800.4,
    queue_id: 1100,
    tft_set_number: 19,
    participants: [
      { puuid: 'other', placement: 1 },
      {
        puuid: me,
        placement,
        level: 8,
        last_round: 30,
        gold_left: 3,
        units: [
          {
            character_id: 'TFT19_Ahri',
            tier: 2,
            rarity: 4,
            itemNames: ['TFT_Item_JeweledGauntlet']
          }
        ],
        traits: [
          ...traits.map(([name, style]) => ({ name, num_units: 4, style })),
          { name: 'TFT19_Inactive', num_units: 1, style: 0 }
        ]
      }
    ]
  }
})

const raw = {
  games: [
    game('a', 1000, 3, [
      ['TFT19_KDA', 2],
      ['TFT19_Choreographer', 1]
    ]),
    game('b', 3000, 1, [['TFT19_KDA', 3]]),
    game('c', 2000, 7, [['TFT19_Bruiser', 1]]),
    { json: { participants: [{ puuid: 'other', placement: 2 }] } }
  ]
}

describe('tft match history', () => {
  it('normalizes ids so client and Tencent data match', () => {
    expect(tftKey('TFT19_Ahri')).toBe('ahri')
    expect(tftKey('DA_19_Ahri')).toBe('ahri')
    expect(tftKey('DA_Nasus19')).toBe('nasus')
    expect(tftKey('DA_KDA19')).toBe('kda')
  })

  it('parses my games newest first and drops inactive traits', () => {
    const games = parseTftMatchHistory(raw, me)
    expect(games.map((g) => g.matchId)).toEqual(['b', 'c', 'a'])
    expect(games[2].traits.map((t) => t.key)).toEqual(['kda', 'choreographer'])
    expect(games[0].units[0]).toMatchObject({
      key: 'ahri',
      star: 2,
      items: ['TFT_Item_JeweledGauntlet']
    })
    expect(games[0].durationSec).toBe(1800)
  })

  it('summarizes placements and favourite traits', () => {
    const s = summarizeTftHistory(parseTftMatchHistory(raw, me))
    expect(s.games).toBe(3)
    expect(s.avgPlacement).toBeCloseTo(11 / 3)
    expect(s.top4Rate).toBeCloseTo(2 / 3)
    expect(s.firstRate).toBeCloseTo(1 / 3)
    expect(s.topTraits[0]).toMatchObject({ key: 'kda', games: 2, avgPlacement: 2 })
  })

  it('handles empty input', () => {
    expect(parseTftMatchHistory(null, me)).toEqual([])
    expect(summarizeTftHistory([])).toMatchObject({ games: 0, avgPlacement: 0 })
  })
})
