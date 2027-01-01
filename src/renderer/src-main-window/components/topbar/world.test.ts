import { describe, expect, it } from 'vitest'

import {
  brandHomeNav,
  emptyLiveWorldNav,
  liveWorldNav,
  liveWorldOf,
  savedWorld,
  startRoute
} from './world'

describe('savedWorld / startRoute', () => {
  it('只认 aram / tft，其他值当作没存过', () => {
    expect(savedWorld('tft')).toBe('tft')
    expect(savedWorld('aram')).toBe('aram')
    expect(savedWorld(null)).toBeNull()
    expect(savedWorld('events')).toBeNull()
  })

  it('启动页：云顶进阵容，大乱斗进英雄出装，没存过进「我的」', () => {
    expect(startRoute('tft')).toEqual({ name: 'tft', params: { section: 'lineups' } })
    expect(startRoute('aram')).toEqual({ name: 'aram' })
    expect(startRoute(null)).toEqual({ name: 'player-tabs' })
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

describe('brandHomeNav（1.6.60：HARU 图标回首页）', () => {
  it('没连客户端：盖回默认页；在世界页不跳，在资讯 / 我的先切大乱斗', () => {
    expect(brandHomeNav({ anyConnected: false, routeName: 'tft', hasQuery: false })).toEqual({
      showDisconnectedHome: true,
      go: null
    })
    expect(brandHomeNav({ anyConnected: false, routeName: 'events', hasQuery: false })).toEqual({
      showDisconnectedHome: true,
      go: { name: 'aram' }
    })
    expect(brandHomeNav({ anyConnected: false, routeName: 'player-tabs', hasQuery: false }).go).toEqual({
      name: 'aram'
    })
  })

  it('1.6.97 已连客户端：从资讯 / 云顶 / 大乱斗 / 我的都回指挥台', () => {
    for (const routeName of ['events', 'tft', 'aram', 'toolkit', 'root', undefined]) {
      expect(brandHomeNav({ anyConnected: true, routeName, hasQuery: false })).toEqual({
        showDisconnectedHome: false,
        go: { name: 'hub' }
      })
    }
  })

  it('已连且已在指挥台：不重复跳；带参数时清掉参数', () => {
    expect(brandHomeNav({ anyConnected: true, routeName: 'hub', hasQuery: false }).go).toBeNull()
    expect(brandHomeNav({ anyConnected: true, routeName: 'hub', hasQuery: true }).go).toEqual({ name: 'hub' })
  })
})

describe('liveWorldOf（1.6.97：大乱斗选人阶段才跳页）', () => {
  const aram = (phase: string, tftLive = false) => liveWorldOf({ phase, lcuWorld: 'aram', tftLive })
  it('房间 / 匹配中 / 确认框：不算正在玩，留在指挥台', () => {
    for (const p of ['Lobby', 'Matchmaking', 'ReadyCheck']) expect(aram(p)).toBeNull()
  })
  it('大乱斗房间里即使云顶开着也不被切去云顶', () => {
    expect(aram('Lobby', true)).toBeNull()
  })
  it('选人起（含对局中、结算）算大乱斗', () => {
    for (const p of ['ChampSelect', 'GameStart', 'InProgress', 'Reconnect', 'EndOfGame'])
      expect(aram(p)).toBe('aram')
  })
  it('配合 liveWorldNav：指挥台上建房不跳，选人时跳，结束后回指挥台', () => {
    const hub = { world: 'hub' as const, fullPath: '/hub' }
    let st = emptyLiveWorldNav()
    const lobby = liveWorldNav(aram('Lobby'), null, hub, st)
    expect(lobby.go).toBeNull()
    st = lobby.state
    const cs = liveWorldNav(aram('ChampSelect'), aram('ReadyCheck'), hub, st)
    expect(cs.go).toEqual({ world: 'aram' })
    const end = liveWorldNav(null, 'aram', { world: 'aram', fullPath: '/aram' }, cs.state)
    expect(end.go).toEqual({ path: '/hub' })
  })
  it('没有英雄联盟对局：云顶开着算云顶', () => {
    expect(liveWorldOf({ phase: 'None', lcuWorld: null, tftLive: true })).toBe('tft')
    expect(liveWorldOf({ phase: null, lcuWorld: null, tftLive: false })).toBeNull()
    expect(liveWorldOf({ phase: 'Lobby', lcuWorld: 'tft', tftLive: false })).toBe('tft')
  })
})
