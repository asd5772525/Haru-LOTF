import { describe, expect, it } from 'vitest'

import {
  csOnChampion,
  csOnManualTab,
  gameflowMyChampionId,
  inGameBuildChampion,
  inGameHoldKey,
  initialCsView,
  myChampSelectChampionId,
  rememberCsChampion
} from './aram-champ-select'

const session = (selfChamp: number, pickChamp = 0) => ({
  localPlayerCellId: 2,
  myTeam: [
    { cellId: 1, championId: 10 },
    { cellId: 2, championId: selfChamp }
  ],
  actions: pickChamp
    ? [[{ actorCellId: 2, type: 'pick', championId: pickChamp, completed: true }]]
    : []
})

describe('myChampSelectChampionId', () => {
  it('prefers my team entry (updated after bench swap / reroll) over a stale pick action', () => {
    expect(myChampSelectChampionId(session(103, 86), 86)).toBe(103)
  })
  it('falls back to current-champion, then pick action', () => {
    expect(myChampSelectChampionId(session(0, 86), 55)).toBe(55)
    expect(myChampSelectChampionId(session(0, 86), null)).toBe(86)
    expect(myChampSelectChampionId(session(0), undefined)).toBeNull()
    expect(myChampSelectChampionId(null, 7)).toBe(7)
  })
})

describe('champ select → build view', () => {
  it('jumps when a champion is assigned', () => {
    const r = csOnChampion(initialCsView(), true, 103)
    expect(r.jump).toBe(true)
  })
  it('does not jump without champion or outside champ select (and resets)', () => {
    expect(csOnChampion(initialCsView(), true, null).jump).toBe(false)
    const r = csOnChampion({ tab: 'build', manualFor: 5 }, false, 103)
    expect(r).toEqual({ state: { tab: 'pick', manualFor: null }, jump: false })
  })
  it('stays on build when swapping champions on the build tab', () => {
    expect(csOnChampion({ tab: 'build', manualFor: null }, true, 86).jump).toBe(false)
  })
  it('respects a manual return to pick for that champion, but jumps again after a swap / reroll', () => {
    const st = csOnManualTab({ tab: 'build', manualFor: null }, 'pick', 103)
    expect(st).toEqual({ tab: 'pick', manualFor: 103 })
    expect(csOnChampion(st, true, 103).jump).toBe(false)
    expect(csOnChampion(st, true, 86).jump).toBe(true)
  })
})

describe('1.6.44 in-game: stay on 英雄出装 with my champion', () => {
  const gd = {
    gameId: 777,
    playerChampionSelections: [
      { championId: 10, puuid: 'other' },
      { championId: 103, puuid: 'me' }
    ],
    teamOne: [{ championId: 103, puuid: 'me', summonerId: 5 }],
    teamTwo: [{ championId: 86, puuid: 'x', summonerId: 6 }]
  }

  it('reads my champion from the gameflow session', () => {
    expect(gameflowMyChampionId(gd, { puuid: 'me' })).toBe(103)
    // playerChampionSelections 没有时走 teamOne / teamTwo（按 puuid 或 summonerId）
    expect(gameflowMyChampionId({ ...gd, playerChampionSelections: [] }, { puuid: 'me' })).toBe(103)
    expect(gameflowMyChampionId({ ...gd, playerChampionSelections: [] }, { summonerId: 5 })).toBe(
      103
    )
    expect(
      gameflowMyChampionId({ teamOne: [{ championId: 0, puuid: 'me' }] }, { puuid: 'me' })
    ).toBeNull()
    expect(gameflowMyChampionId(null, { puuid: 'me' })).toBeNull()
    expect(gameflowMyChampionId(gd, null)).toBeNull()
  })

  it('remembers the last champ-select champion, ignoring empty ids', () => {
    const a = rememberCsChampion(null, 103, 777)
    expect(a).toEqual({ championId: 103, gameId: 777 })
    expect(rememberCsChampion(a, 0, 777)).toBe(a)
    expect(rememberCsChampion(a, null, 0)).toBe(a)
    expect(rememberCsChampion(a, 86, 0)).toEqual({ championId: 86, gameId: null })
  })

  it('holds the build tab only in game phases of a build mode', () => {
    const last = { championId: 103, gameId: 777 }
    const base = { buildMode: true, gameId: 777, gameflowChampionId: null, last }
    expect(inGameBuildChampion({ ...base, phase: 'GameStart' })).toBe(103)
    expect(inGameBuildChampion({ ...base, phase: 'InProgress' })).toBe(103)
    expect(inGameBuildChampion({ ...base, phase: 'Reconnect' })).toBe(103)
    // 选人中由选人面板管；结束后不干预
    for (const ph of [
      'ChampSelect',
      'WaitingForStats',
      'PreEndOfGame',
      'EndOfGame',
      'Lobby',
      'None',
      null
    ])
      expect(inGameBuildChampion({ ...base, phase: ph })).toBeNull()
    // 不是大乱斗页接管的模式（峡谷排位、斗魂竞技场等）
    expect(inGameBuildChampion({ ...base, buildMode: false, phase: 'InProgress' })).toBeNull()
  })

  it('prefers the gameflow champion (final after swaps), falls back to the remembered one of the same game', () => {
    const last = { championId: 103, gameId: 777 }
    expect(
      inGameBuildChampion({
        phase: 'InProgress',
        buildMode: true,
        gameId: 777,
        gameflowChampionId: 86,
        last
      })
    ).toBe(86)
    // 上一局记下的英雄不用
    expect(
      inGameBuildChampion({
        phase: 'InProgress',
        buildMode: true,
        gameId: 888,
        gameflowChampionId: null,
        last
      })
    ).toBeNull()
    // gameId 不知道时照样用
    expect(
      inGameBuildChampion({
        phase: 'InProgress',
        buildMode: true,
        gameId: null,
        gameflowChampionId: null,
        last
      })
    ).toBe(103)
    expect(
      inGameBuildChampion({
        phase: 'InProgress',
        buildMode: true,
        gameId: 1,
        gameflowChampionId: null,
        last: { championId: 103, gameId: null }
      })
    ).toBe(103)
    expect(
      inGameBuildChampion({
        phase: 'InProgress',
        buildMode: true,
        gameId: 1,
        gameflowChampionId: null,
        last: null
      })
    ).toBeNull()
  })

  it('hold key is per game + champion', () => {
    expect(inGameHoldKey(777, 103)).toBe('777|103')
    expect(inGameHoldKey(null, 103)).toBe('|103')
  })
})
