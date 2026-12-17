import { describe, expect, it } from 'vitest'

import {
  dayTime,
  lcuCardState,
  lineupSummary,
  newsSummary,
  nextBrowsingOffline,
  shortStatDate,
  shouldShowDisconnectedHome,
  tftCardState
} from './disconnected-home'

const base = { lcuConnected: false, tftActive: false, tftKnown: true, routeName: 'tft', browsingOffline: false }

describe('shouldShowDisconnectedHome', () => {
  it('两个客户端都没连、在世界页 → 显示', () => {
    expect(shouldShowDisconnectedHome(base)).toBe(true)
    expect(shouldShowDisconnectedHome({ ...base, routeName: 'aram' })).toBe(true)
  })
  it('任一客户端连上 → 不显示', () => {
    expect(shouldShowDisconnectedHome({ ...base, lcuConnected: true })).toBe(false)
    expect(shouldShowDisconnectedHome({ ...base, tftActive: true })).toBe(false)
  })
  it('云顶状态还不知道时先不盖', () => {
    expect(shouldShowDisconnectedHome({ ...base, tftKnown: false })).toBe(false)
  })
  it('用户主动看离线内容 / 不在世界页 → 不显示', () => {
    expect(shouldShowDisconnectedHome({ ...base, browsingOffline: true })).toBe(false)
    expect(shouldShowDisconnectedHome({ ...base, routeName: 'player-tabs' })).toBe(false)
    expect(shouldShowDisconnectedHome({ ...base, routeName: 'events' })).toBe(false)
  })
})

describe('nextBrowsingOffline', () => {
  it('连上过、又全部断开 → 清掉，回到默认页', () => {
    expect(nextBrowsingOffline(true, false, true)).toBe(false)
  })
  it('其他情况保持', () => {
    expect(nextBrowsingOffline(true, true, false)).toBe(true)
    expect(nextBrowsingOffline(true, false, false)).toBe(true)
    expect(nextBrowsingOffline(false, true, false)).toBe(false)
  })
})

describe('客户端卡片状态', () => {
  it('英雄联盟', () => {
    expect(lcuCardState({ connected: false, connecting: false, launched: 0 }).text).toBe('未运行 · 扫描中')
    expect(lcuCardState({ connected: false, connecting: false, launched: 1 }).text).toBe('已运行 · 等待连接')
    expect(lcuCardState({ connected: false, connecting: true, launched: 1 }).text).toBe('已运行 · 连接中')
    const ok = lcuCardState({ connected: true, connecting: false, launched: 1 })
    expect(ok.tone).toBe('ok')
    expect(ok.scanning).toBe(false)
  })
  it('云顶', () => {
    expect(tftCardState(null, false).text).toBe('检测中')
    expect(tftCardState(null, true).text).toBe('未运行 · 扫描中')
    expect(tftCardState({ clientActive: false, processRunning: true }, true).text).toBe('已运行 · 等待识别')
    expect(tftCardState({ clientActive: true }, true).tone).toBe('ok')
  })
})

describe('lineupSummary', () => {
  const L = (quality: string, core: string[], heroes: [string, number][] = []) => ({
    quality,
    coreHeroIds: core,
    heroes: heroes.map(([heroId, n]) => ({ heroId, equipment: Array(n).fill('e') }))
  })
  it('S 级计数含 SS，评级高的阵容先取核心棋子并去重', () => {
    const r = lineupSummary([
      L('A', ['a1']),
      L('S', ['s1']),
      L('SS', ['ss1']),
      L('S', ['s1', 's2']),
      L('B', [], [
        ['b1', 1],
        ['b2', 3]
      ])
    ])
    expect(r.total).toBe(5)
    expect(r.sCount).toBe(3)
    expect(r.heroIds).toEqual(['ss1', 's1', 's2', 'a1'])
  })
  it('没写核心时取装备最多的棋子', () => {
    const r = lineupSummary([L('B', [], [
      ['b1', 1],
      ['b2', 3]
    ])])
    expect(r.heroIds).toEqual(['b2'])
  })
  it('空数据', () => {
    expect(lineupSummary([])).toEqual({ total: 0, sCount: 0, heroIds: [] })
  })
})

describe('格式化', () => {
  const now = new Date(2026, 11, 17, 15, 0)
  it('dayTime', () => {
    expect(dayTime(new Date(2026, 11, 17, 11, 22).getTime(), now)).toBe('今天 11:22')
    expect(dayTime(new Date(2026, 11, 16, 9, 5).getTime(), now)).toBe('昨天 09:05')
    expect(dayTime(new Date(2026, 11, 14, 18, 30).getTime(), now)).toBe('12-14 18:30')
    expect(dayTime(null, now)).toBe('')
  })
  it('shortStatDate', () => {
    expect(shortStatDate('20261216')).toBe('12-16')
    expect(shortStatDate('')).toBe('')
  })
  it('newsSummary', () => {
    expect(newsSummary(null, null)).toBeNull()
    expect(newsSummary({ version: '19.2', count: 15 }, { version: '16.24', count: 8 })).toEqual({
      label: '云顶 19.2 · 大乱斗 16.24 改动',
      total: 23
    })
    expect(newsSummary(null, { version: '16.24', count: 8 })).toEqual({ label: '大乱斗 16.24 改动', total: 8 })
  })
})
