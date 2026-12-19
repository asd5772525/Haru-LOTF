import { describe, expect, it } from 'vitest'

import { emptyLiveWorldNav, liveWorldNav, savedWorld, startRoute } from './world'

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
