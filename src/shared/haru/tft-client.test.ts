import { describe, expect, it } from 'vitest'

import {
  acceptPathFor,
  collectApiPaths,
  dedupeCredentials,
  interestingPaths,
  isInGamePhase,
  isPendingReadyCheck,
  parseCommandLineCredentials,
  parseLockfile,
  phaseFromEvent,
  pickReadyCheckPaths
} from './tft-client'
import { parseTftLogLine, phaseOfTftLobbyState } from './tft-client'

describe('tft client local api', () => {
  it('parses lockfile', () => {
    expect(parseLockfile('Riot Client:1234:56789:abcDEF-_:https')).toEqual({
      source: 'lockfile(Riot Client)',
      port: 56789,
      token: 'abcDEF-_',
      pid: 1234
    })
    expect(parseLockfile('bad')).toBeNull()
  })

  it('parses command lines', () => {
    const cmd =
      '"C:/x/TFT.exe" --app-port=50123 --remoting-auth-token=tok1 --riotclient-app-port=60000 "--riotclient-auth-token=tok2"'
    expect(parseCommandLineCredentials('TFT.exe', cmd, 9)).toEqual([
      { source: 'TFT.exe', port: 50123, token: 'tok1', pid: 9 },
      { source: 'TFT.exe→RiotClient', port: 60000, token: 'tok2' }
    ])
    expect(parseCommandLineCredentials('x', 'nothing')).toEqual([])
    expect(
      dedupeCredentials([
        { source: 'a', port: 1, token: 't' },
        { source: 'b', port: 1, token: 't' }
      ])
    ).toHaveLength(1)
  })

  it('collects paths from /help in different shapes', () => {
    const help = {
      functions: {
        GetTftMatchmakingV1ReadyCheck: {
          http_method: 'GET',
          url: '/tft-matchmaking/v1/ready-check'
        },
        PostTftMatchmakingV1ReadyCheckAccept: 'POST /tft-matchmaking/v1/ready-check/accept'
      },
      events: { OnJsonApiEvent_tft_gameflow_v1_gameflow_phase: '/tft-gameflow/v1/gameflow-phase' },
      '/lol-summoner/v1/current-summoner': {},
      types: { Foo: { description: 'not a path' } }
    }
    const paths = collectApiPaths(help)
    expect(paths).toContain('/tft-matchmaking/v1/ready-check')
    expect(paths).toContain('/tft-matchmaking/v1/ready-check/accept')
    expect(paths).toContain('/lol-summoner/v1/current-summoner')
    expect(interestingPaths(paths)).not.toContain('/lol-summoner/v1/current-summoner')

    const rc = pickReadyCheckPaths(paths)
    expect(rc.state).toEqual(['/tft-matchmaking/v1/ready-check'])
    expect(rc.accept).toEqual(['/tft-matchmaking/v1/ready-check/accept'])
    expect(acceptPathFor('/tft-matchmaking/v1/ready-check', paths)).toBe(
      '/tft-matchmaking/v1/ready-check/accept'
    )
    expect(acceptPathFor('/x/v1/ready-check', [])).toBe('/x/v1/ready-check/accept')
  })

  it('detects pending ready check', () => {
    expect(isPendingReadyCheck({ state: 'InProgress', playerResponse: 'None' })).toBe(true)
    expect(isPendingReadyCheck({ state: 'InProgress', playerResponse: 'Accepted' })).toBe(false)
    expect(isPendingReadyCheck({ state: 'Invalid', playerResponse: 'None' })).toBe(false)
    expect(isPendingReadyCheck({ status: 'Pending' })).toBe(true)
    expect(isPendingReadyCheck({ state: 'InProgress', hasAccepted: true })).toBe(false)
    expect(isPendingReadyCheck(null)).toBe(false)
  })

  it('reads phase', () => {
    expect(phaseFromEvent('/tft-gameflow/v1/gameflow-phase', 'InProgress')).toBe('InProgress')
    expect(phaseFromEvent('/x/phase', { phase: 'Lobby' })).toBe('Lobby')
    expect(phaseFromEvent('/x/session', 'InProgress')).toBeNull()
    expect(isInGamePhase('GameStart')).toBe(true)
    expect(isInGamePhase('Lobby')).toBe(false)
  })
})

describe('TFT standalone client log', () => {
  it('parses lobby states and party events', () => {
    expect(
      parseTftLogLine(
        '[2026.12.13-04.55.01:123][ 12]LogTFT: Entering LobbyState[ETFTLobbyState::Matchmaking]'
      )
    ).toEqual({ kind: 'lobby', state: 'Matchmaking' })
    expect(
      parseTftLogLine('LogTFTParties: TFTPartiesService_0: Event[AFK_CHECK] received')
    ).toEqual({
      kind: 'party',
      name: 'AFK_CHECK'
    })
    // 1.6.31 的宽松规则已去掉：只认 Event[AFK_CHECK]
    expect(parseTftLogLine('LogTFTLobby: ReadyCheck started, 10s')).toBeNull()
    expect(parseTftLogLine('LogTFT: SomeOtherService: Event[AFK_CHECK]')).toEqual({
      kind: 'party',
      name: 'AFK_CHECK'
    })
    expect(parseTftLogLine('LogTFTLobby: AfkCheck accepted by player')).toBeNull()
    expect(parseTftLogLine('LogNet: Joining game server at Host[1.2.3.4]')).toEqual({
      kind: 'joining'
    })
    expect(parseTftLogLine('LogExit: Exiting.')).toEqual({ kind: 'exit' })
    expect(parseTftLogLine('LogTemp: something else')).toBeNull()
  })
  it('maps lobby states to phases', () => {
    expect(phaseOfTftLobbyState('InGame')).toBe('InProgress')
    expect(phaseOfTftLobbyState('SoloMode')).toBe('Lobby')
    expect(phaseOfTftLobbyState('EndOfGameSummary')).toBe('EndOfGame')
  })
})
