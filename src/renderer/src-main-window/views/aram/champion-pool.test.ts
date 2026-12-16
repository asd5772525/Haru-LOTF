import { describe, expect, it } from 'vitest'

import { computeChampionPool, isPoolChampion, mergePoolGames, poolGameOf } from './champion-pool'

const g = (gameId: number, championId: number, win: boolean, mode = 'KIWI') => ({
  gameId,
  championId,
  win,
  mode,
  at: gameId
})

describe('champion pool', () => {
  it('parses LCU games', () => {
    expect(
      poolGameOf({
        gameId: 1,
        gameMode: 'ARAM',
        gameCreation: 5,
        gameDuration: 1200,
        participants: [{ championId: 103, stats: { win: true } }]
      })
    ).toEqual({ gameId: 1, championId: 103, win: true, mode: 'ARAM', at: 5 })
    expect(poolGameOf({ gameMode: 'CLASSIC', participants: [{ championId: 1 }] })).toBeNull()
    expect(
      poolGameOf({ gameMode: 'ARAM', gameDuration: 100, participants: [{ championId: 1 }] })
    ).toBeNull()
  })

  it('computes most played and best winrate with min games', () => {
    const games = [
      g(1, 10, true),
      g(2, 10, false),
      g(3, 10, true),
      g(4, 10, false),
      g(5, 20, true),
      g(6, 20, true),
      g(7, 20, true),
      g(8, 30, true)
    ]
    const pool = computeChampionPool(games, { minGames: 3 })
    expect(pool.mostPlayed[0].championId).toBe(10)
    expect(pool.bestWinRate.map((c) => c.championId)).toEqual([20, 10])
    expect(isPoolChampion(pool, 20)).toBe(true)
    expect(isPoolChampion(pool, 30)).toBe(false)
  })

  it('merges by game id', () => {
    expect(mergePoolGames([g(1, 1, true)], [g(1, 1, true), g(2, 2, false)]).map((x) => x.gameId)).toEqual([2, 1])
  })
})
