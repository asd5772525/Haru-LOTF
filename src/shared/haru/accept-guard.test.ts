import { describe, expect, it } from 'vitest'

import { inCooldown, shouldAutoAcceptLcu, shouldCancelTftAccept } from './accept-guard'
import { parseTftLogLine } from './tft-client'

describe('shouldAutoAcceptLcu', () => {
  it('确认框弹出、还没回应 → 接受', () => {
    expect(shouldAutoAcceptLcu('ReadyCheck', null)).toBe(true)
    expect(
      shouldAutoAcceptLcu('Matchmaking', { state: 'InProgress', playerResponse: 'None' })
    ).toBe(true)
  })
  it('玩家已拒绝 / 已接受 → 不接受（阶段还停在 ReadyCheck 也一样）', () => {
    expect(
      shouldAutoAcceptLcu('ReadyCheck', { state: 'InProgress', playerResponse: 'Declined' })
    ).toBe(false)
    expect(
      shouldAutoAcceptLcu('ReadyCheck', { state: 'InProgress', playerResponse: 'Accepted' })
    ).toBe(false)
  })
  it('不在确认框 → 不接受', () => {
    expect(shouldAutoAcceptLcu('Lobby', null)).toBe(false)
    expect(shouldAutoAcceptLcu('Matchmaking', { state: 'Invalid', playerResponse: 'None' })).toBe(
      false
    )
    expect(shouldAutoAcceptLcu(null, undefined)).toBe(false)
  })
})

describe('inCooldown', () => {
  it('刚接受过的几秒内不重复排接受', () => {
    expect(inCooldown(1000, 2000, 2500)).toBe(true)
    expect(inCooldown(1000, 4000, 2500)).toBe(false)
    expect(inCooldown(0, 100, 2500)).toBe(false)
  })
})

describe('shouldCancelTftAccept', () => {
  const ev = (line: string) => parseTftLogLine(line)!
  it('只在明确证据时取消：客户端退出 / 已在连游戏服务器', () => {
    expect(shouldCancelTftAccept(ev('LogExit: Exiting.'))).toBe(true)
    expect(shouldCancelTftAccept(ev('Joining game server at Host[1.2.3.4]'))).toBe(true)
  })
  it('确认框前后回到大厅状态、各种事件名都不取消（1.6.32 的失效原因）', () => {
    expect(shouldCancelTftAccept(ev('TFTPartiesService_0: Event[AFK_CHECK] received'))).toBe(false)
    expect(shouldCancelTftAccept(ev('Entering LobbyState[ETFTLobbyState::Frontend]'))).toBe(false)
    expect(shouldCancelTftAccept(ev('Entering LobbyState[ETFTLobbyState::SoloMode]'))).toBe(false)
    expect(shouldCancelTftAccept(ev('Entering LobbyState[ETFTLobbyState::SocialMode]'))).toBe(false)
    expect(shouldCancelTftAccept(ev('Entering LobbyState[ETFTLobbyState::Matchmaking]'))).toBe(
      false
    )
    expect(
      shouldCancelTftAccept(ev('TFTPartiesService_0: Event[PARTY_MEMBER_LEFT] received'))
    ).toBe(false)
    expect(shouldCancelTftAccept(ev('TFTPartiesService_0: Event[MATCHMAKING] received'))).toBe(
      false
    )
  })
})
