import { describe, expect, it } from 'vitest'

import {
  PICKER_MAX,
  hubPickerVisible,
  pickerGroupOf,
  pickerLayout,
  pickerShortName
} from './hub-picker'

describe('hubPickerVisible（1.6.110 没有房间时摆模式）', () => {
  const base = { connected: true, phase: 'None', hasLobby: false }
  it('连着、主界面、没有房间 → 摆', () => {
    expect(hubPickerVisible(base)).toBe(true)
    expect(hubPickerVisible({ ...base, phase: null })).toBe(true)
  })
  it('没连上不摆（断开的首页不受影响）', () => {
    expect(hubPickerVisible({ ...base, connected: false })).toBe(false)
  })
  it('房间 / 排队 / 确认 / 选人 / 对局都不摆', () => {
    for (const p of [
      'Lobby',
      'Matchmaking',
      'ReadyCheck',
      'ChampSelect',
      'InProgress',
      'EndOfGame'
    ])
      expect(hubPickerVisible({ ...base, phase: p })).toBe(false)
    expect(hubPickerVisible({ ...base, hasLobby: true })).toBe(false)
  })
  it('云顶指挥台、英雄联盟里还挂着大乱斗房间 → 有房间，不摆', () => {
    expect(
      hubPickerVisible({
        connected: true,
        phase: 'Lobby',
        hasLobby: true,
        tft: { active: true, lobbyState: 'Frontend' }
      })
    ).toBe(false)
  })
  it('云顶客户端在小队 / 排队 / 确认框 → 不摆；云顶主界面 → 摆', () => {
    expect(hubPickerVisible({ ...base, tft: { active: true, lobbyState: 'Lobby' } })).toBe(false)
    expect(hubPickerVisible({ ...base, tft: { active: true, lobbyState: 'Matchmaking' } })).toBe(
      false
    )
    expect(
      hubPickerVisible({
        ...base,
        tft: { active: true, lobbyState: 'Frontend', readyPending: true }
      })
    ).toBe(false)
    expect(hubPickerVisible({ ...base, tft: { active: true, lobbyState: 'Frontend' } })).toBe(true)
    expect(hubPickerVisible({ ...base, tft: { active: false, lobbyState: 'InGame' } })).toBe(true)
  })
})

describe('pickerGroupOf（默认分组）', () => {
  const all = ['aram', 'sr', 'tft', 'other']
  it('大乱斗指挥台默认大乱斗，云顶指挥台默认云顶之弈', () => {
    expect(pickerGroupOf('aram', null, all)).toBe('aram')
    expect(pickerGroupOf('tft', {}, all)).toBe('tft')
  })
  it('每种指挥台模式各记各的', () => {
    const saved = { aram: 'sr', tft: 'other' }
    expect(pickerGroupOf('aram', saved, all)).toBe('sr')
    expect(pickerGroupOf('tft', saved, all)).toBe('other')
  })
  it('记住的组现在没有模式 / 不认识 → 回到默认', () => {
    expect(pickerGroupOf('aram', { aram: 'sr' }, ['aram', 'tft'])).toBe('aram')
    expect(pickerGroupOf('aram', { aram: 'xx' }, ['xx', 'aram'])).toBe('aram')
  })
  it('默认组没有开放的模式也照样选它（不偷偷换组）', () => {
    expect(pickerGroupOf('tft', null, ['aram', 'sr'])).toBe('tft')
  })
})

describe('pickerLayout', () => {
  it('左边多一块，右边其余', () => {
    expect(pickerLayout([1])).toEqual({ left: [1], right: [], more: false })
    expect(pickerLayout([1, 2, 3])).toEqual({ left: [1, 2], right: [3], more: false })
    expect(pickerLayout([1, 2, 3, 4, 5, 6])).toEqual({
      left: [1, 2, 3],
      right: [4, 5, 6],
      more: false
    })
  })
  it('超过上限：摆 5 块 + 更多', () => {
    const r = pickerLayout([1, 2, 3, 4, 5, 6, 7, 8])
    expect(r.more).toBe(true)
    expect(r.left.length + r.right.length + 1).toBe(PICKER_MAX)
    expect(r.left).toEqual([1, 2, 3])
    expect(r.right).toEqual([4, 5])
  })
})

describe('pickerShortName', () => {
  it('常见长名缩短，其余原样', () => {
    expect(pickerShortName('排位赛 单排/双排')).toBe('单双排位')
    expect(pickerShortName('排位赛 灵活组排')).toBe('灵活排位')
    expect(pickerShortName('云顶之弈（匹配）')).toBe('云顶匹配')
    expect(pickerShortName('云顶之弈(排位)')).toBe('云顶排位')
    expect(pickerShortName(' 海克斯大乱斗 ')).toBe('海克斯大乱斗')
  })
})
