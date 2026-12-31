import { describe, expect, it } from 'vitest'

import {
  gameModeBody,
  lobbyRouteFor,
  maxPartySizeOf,
  pickTftParty,
  sgpErrorText,
  tftPartyPaths
} from './tft-party'

describe('1.6.92 云顶独立客户端建房', () => {
  it('挑 tft 小队', () => {
    expect(
      pickTftParty({
        parties: [
          { partyProduct: 'lol', partyId: 'a', platformId: 'HN1' },
          { partyProduct: 'tft', partyId: 'b', platformId: 'HN1' }
        ]
      })
    ).toEqual({ partyId: 'b', platformId: 'HN1' })
    expect(
      pickTftParty({ parties: [{ partyProduct: 'lol', partyId: 'a', platformId: 'x' }] })
    ).toBe(null)
    expect(pickTftParty(null)).toBe(null)
  })
  it('人数上限与请求体', () => {
    expect(maxPartySizeOf({ maximumParticipantListSize: 5 })).toBe(5)
    expect(maxPartySizeOf({})).toBe(8)
    expect(gameModeBody(1090, 8)).toEqual({
      queueId: 1090,
      maxPartySize: 8,
      gameCustomization: {},
      gameType: ''
    })
    expect(tftPartyPaths.gameMode('p/1')).toBe('/parties-ledge/v1/parties/p%2F1/gamemode')
  })
  it('按客户端选路', () => {
    expect(lobbyRouteFor({ gameMode: 'TFT' }, true)).toBe('tft')
    expect(lobbyRouteFor({ gameMode: 'TFT' }, false)).toBe('lcu')
    expect(lobbyRouteFor({ gameMode: 'KIWI' }, true)).toBe('lcu')
  })
  it('错误文字', () => {
    expect(sgpErrorText(400, { errorCode: 'X', message: 'bad' })).toBe('400 X bad')
    expect(sgpErrorText(undefined, null)).toBe('无响应')
  })
})
