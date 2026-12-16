import { describe, expect, it } from 'vitest'

import { emptyLiveWorldNav, gameflowStepIndex, liveWorldNav, worldSteps } from './world'

describe('gameflowStepIndex', () => {
  it('大乱斗：大厅 → 匹配 → 选人 → 对局中 → 结算', () => {
    expect(gameflowStepIndex('Lobby', 'aram')).toBe(0)
    expect(gameflowStepIndex('ReadyCheck', 'aram')).toBe(1)
    expect(gameflowStepIndex('ChampSelect', 'aram')).toBe(2)
    expect(gameflowStepIndex('InProgress', 'aram')).toBe(3)
    expect(gameflowStepIndex('EndOfGame', 'aram')).toBe(4)
  })

  it('云顶没有选人页，ChampSelect 算作匹配', () => {
    expect(gameflowStepIndex('ChampSelect', 'tft')).toBe(1)
    expect(gameflowStepIndex('InProgress', 'tft')).toBe(2)
    expect(gameflowStepIndex('PreEndOfGame', 'tft')).toBe(3)
    expect(worldSteps('tft')).toHaveLength(4)
  })

  it('未知或空阶段回到大厅', () => {
    expect(gameflowStepIndex(null, 'aram')).toBe(0)
    expect(gameflowStepIndex('None', 'tft')).toBe(0)
  })
})

describe('liveWorldNav', () => {
  const me = { world: null, fullPath: '/me/history' }
  it('进入大乱斗：切到大乱斗并记下原页面；结束后回去', () => {
    const a = liveWorldNav('aram', null, me, emptyLiveWorldNav())
    expect(a.go).toEqual({ world: 'aram' })
    expect(a.state).toEqual({ returnTo: '/me/history', autoWorld: 'aram' })
    const b = liveWorldNav(null, 'aram', { world: 'aram', fullPath: '/aram' }, a.state)
    expect(b.go).toEqual({ path: '/me/history' })
    expect(b.state).toEqual(emptyLiveWorldNav())
  })
  it('云顶进程开着 → 云顶；已经在云顶页就不动也不回跳', () => {
    const a = liveWorldNav('tft', null, { world: 'tft', fullPath: '/tft/lineups' }, emptyLiveWorldNav())
    expect(a.go).toBeNull()
    const b = liveWorldNav(null, 'tft', { world: 'tft', fullPath: '/tft/lineups' }, a.state)
    expect(b.go).toBeNull()
  })
  it('对局中用户自己切走 → 结束后不拉回', () => {
    const a = liveWorldNav('aram', null, me, emptyLiveWorldNav())
    const b = liveWorldNav(null, 'aram', { world: 'events', fullPath: '/events' }, a.state)
    expect(b.go).toBeNull()
  })
  it('大乱斗直接接云顶：返回地址保持最早的页面', () => {
    const a = liveWorldNav('aram', null, me, emptyLiveWorldNav())
    const b = liveWorldNav('tft', 'aram', { world: 'aram', fullPath: '/aram' }, a.state)
    expect(b.go).toEqual({ world: 'tft' })
    expect(b.state.returnTo).toBe('/me/history')
  })
  it('没有变化 → 不动', () => {
    const st = { returnTo: '/x', autoWorld: 'aram' as const }
    expect(liveWorldNav('aram', 'aram', me, st)).toEqual({ go: null, state: st })
  })
})
