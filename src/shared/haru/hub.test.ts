import { describe, expect, it } from 'vitest'

import {
  availabilityLabel,
  baseSkinIdOf,
  friendStatusText,
  modeLabel,
  onlineFriends,
  pickOwnedSkins,
  quickQueues,
  shortNumber,
  summarizeRecentGames
} from './hub'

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

describe('1.6.66 hub quick queues / availability', () => {
  it('finds presets by name, respects eligibility', () => {
    const queues = [
      { id: 450, name: '极地大乱斗' },
      { id: 2400, name: '海克斯大乱斗' },
      { id: 420, name: '单双排位' },
      { id: 440, name: '灵活排位' },
      { id: 490, name: '快速匹配' },
      { id: 900, name: '无限乱斗' },
      { id: 1090, name: '云顶之弈' },
      { id: 1100, name: '云顶之弈（排位赛）' }
    ]
    expect(quickQueues(queues, null).map((q) => q.short)).toEqual([
      '海克斯',
      '极地',
      '匹配',
      '单双',
      '灵活',
      '云顶'
    ])
    expect(quickQueues(queues, null).find((q) => q.key === 'tft')?.queueId).toBe(1090)
    expect(quickQueues(queues, null).find((q) => q.key === 'normal')?.queueId).toBe(490)
    expect(quickQueues(queues, new Set([450, 2400])).map((q) => q.queueId)).toEqual([2400, 450])
    expect(quickQueues(null, null)).toEqual([])
    expect(availabilityLabel('away')?.label).toBe('离开')
    expect(availabilityLabel('online')?.label).toBe('在线')
    expect(availabilityLabel('xx')).toBeNull()
  })
})

describe('1.6.67 avgDamage / shortNumber', () => {
  it('averages damage and formats', () => {
    const mk = (id: number, dmg: number) => ({
      gameId: id,
      gameDuration: 900,
      gameCreation: id,
      participants: [
        { participantId: 1, championId: 10, stats: { win: true, totalDamageDealtToChampions: dmg } }
      ]
    })
    expect(summarizeRecentGames([mk(1, 30000), mk(2, 20000)], null).avgDamage).toBe(25000)
    expect(summarizeRecentGames([], null).avgDamage).toBe(0)
    expect(shortNumber(31234)).toBe('31.2k')
    expect(shortNumber(8000)).toBe('8000')
    expect(shortNumber(0)).toBe('-')
  })
})

describe('1.6.68 owned skins', () => {
  it('owned only, equipped first, base last, newest first', () => {
    const skins = [
      { id: 103000, name: '阿狸', isBase: true, ownership: { owned: true } },
      { id: 103014, name: '星之守护者', ownership: { owned: true } },
      { id: 103027, name: '灵魂莲华', ownership: { owned: true } },
      { id: 103066, name: 'K/DA ALL OUT', ownership: { owned: true } },
      { id: 103086, name: '未拥有', ownership: { owned: false } }
    ]
    const r = pickOwnedSkins(skins, 103027)
    expect(r.total).toBe(4)
    expect(r.list.map((s) => s.id)).toEqual([103027, 103066, 103014])
    expect(pickOwnedSkins(skins, null, 5).list.at(-1)?.id).toBe(103000)
    expect(pickOwnedSkins(null, 1)).toEqual({ total: 0, list: [] })
  })
})

describe('1.6.98 选了炫彩按所属皮肤展示', () => {
  it('maps chroma id to its parent skin', () => {
    const skins = [
      { id: 1000, name: '经典', isBase: true, ownership: { owned: true } },
      { id: 1005, name: 'A', ownership: { owned: true }, chromas: [{ id: 1020 }] },
      { id: 1007, name: 'B', ownership: { owned: true } }
    ]
    expect(baseSkinIdOf(skins, 1020)).toBe(1005)
    expect(baseSkinIdOf(skins, 1007)).toBe(1007)
    expect(baseSkinIdOf(skins, null)).toBeNull()
    expect(pickOwnedSkins(skins, 1020).list[0].id).toBe(1005)
  })
})
