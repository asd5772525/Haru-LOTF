import { describe, expect, it } from 'vitest'

import { friendStatusText, modeLabel, onlineFriends, summarizeRecentGames } from './hub'

const game = (id: number, win: boolean, champ = 1, k = 5, d = 2, a = 3, dur = 1200) => ({
  gameId: id,
  gameMode: 'KIWI',
  gameDuration: dur,
  gameCreation: id * 1000,
  participantIdentities: [{ participantId: 1, player: { puuid: 'me' } }],
  participants: [
    { participantId: 1, championId: champ, stats: { win, kills: k, deaths: d, assists: a } }
  ]
})

describe('1.6.65 hub', () => {
  it('summarizes recent games newest first, skips remakes and dupes', () => {
    const r = summarizeRecentGames(
      [
        game(1, false),
        game(3, true, 2),
        game(2, true, 2),
        game(4, true, 2),
        game(4, true),
        game(5, true, 9, 0, 0, 0, 200)
      ],
      'me'
    )
    expect(r.games.map((g) => g.gameId)).toEqual([4, 3, 2, 1])
    expect(r.wins).toBe(3)
    expect(r.total).toBe(4)
    expect(r.streak).toBe(3)
    expect(r.kda).toBe(4)
    expect(r.topChampion).toEqual({ id: 2, games: 3, wins: 3 })
  })

  it('handles empty and loss streaks', () => {
    expect(summarizeRecentGames(null, 'me')).toMatchObject({
      total: 0,
      kda: 0,
      streak: 0,
      topChampion: null
    })
    expect(summarizeRecentGames([game(2, false), game(1, false)], 'me').streak).toBe(-2)
  })

  it('friend status and ordering', () => {
    expect(friendStatusText({ puuid: 'a', gameName: 'a', availability: 'offline' })).toBeNull()
    expect(
      friendStatusText({
        puuid: 'a',
        gameName: 'a',
        availability: 'dnd',
        lol: { gameStatus: 'inGame' }
      })?.text
    ).toBe('游戏中')
    const list = onlineFriends([
      { puuid: '1', gameName: 'b', availability: 'chat' },
      { puuid: '2', gameName: 'a', availability: 'away' },
      { puuid: '3', gameName: 'c', availability: 'dnd', lol: { gameStatus: 'inGame' } },
      { puuid: '4', gameName: 'd', availability: 'offline' }
    ])
    expect(list.map((f) => f.statusText)).toEqual(['游戏中', '在线', '离开'])
    expect(modeLabel('KIWI')).toBe('海克斯大乱斗')
    expect(modeLabel('XYZ')).toBe('XYZ')
  })
})
