import { describe, expect, it } from 'vitest'

import { agoText, explainAcceptFailure, lcuLight, mmss, nowStatus, tftLight } from './hint-status'

describe('hint-status', () => {
  it('lights', () => {
    expect(lcuLight(true, false, 'Matchmaking')).toEqual({ light: 'ok', text: '匹配中' })
    expect(lcuLight(false, true, null).light).toBe('warn')
    expect(lcuLight(false, false, null).light).toBe('off')
    expect(tftLight(null).light).toBe('off')
    expect(tftLight({ clientActive: true, lobbyState: null } as any)).toEqual({ light: 'warn', text: '已打开' })
    expect(tftLight({ clientActive: true, lobbyState: 'InGame' } as any).text).toBe('对局中')
  })
  it('explains failures', () => {
    expect(explainAcceptFailure('fail 英雄联盟客户端未连接（接受云顶对局要用它的会话）').reason).toBe(
      '英雄联盟客户端未连接'
    )
    expect(explainAcceptFailure('fail 401 x').reason).toContain('过期')
  })
  it('ago', () => {
    expect(agoText(1000, 1300)).toBe('0.3 秒前')
    expect(agoText(0)).toBe('')
    expect(agoText(1, 1 + 120_000)).toBe('2 分钟前')
  })
})

describe('nowStatus（1.6.60：顶栏中间状态）', () => {
  const base = { lcuConnected: true, phase: 'None', tftActive: false }
  it('匹配中带已排 / 预计时间', () => {
    expect(
      nowStatus({ ...base, phase: 'Matchmaking', queueName: '海克斯大乱斗', timeInQueue: 65.4, estimatedQueueTime: 120 })
    ).toEqual({ tone: 'live', text: '海克斯大乱斗 · 匹配中', sub: '已排 1:05 / 预计 2:00' })
  })
  it('选人阶段显示已选英雄', () => {
    expect(nowStatus({ ...base, phase: 'ChampSelect', champName: '阿狸' })?.sub).toBe('已选 阿狸')
    expect(nowStatus({ ...base, phase: 'ChampSelect' })?.sub).toBe('还没选英雄')
    expect(nowStatus({ ...base, phase: 'ChampSelect' })?.text).toBe('选人')
  })
  it('云顶对局 / 空闲 / 没开', () => {
    expect(nowStatus({ lcuConnected: false, phase: null, tftActive: true, tftLobbyState: 'InGame' })?.text).toBe(
      '云顶 · 对局中'
    )
    expect(nowStatus(base)?.tone).toBe('idle')
    expect(nowStatus({ lcuConnected: false, phase: null, tftActive: false })?.tone).toBe('off')
  })
  it('mmss', () => {
    expect(mmss(0)).toBe('0:00')
    expect(mmss(599.9)).toBe('9:59')
  })
})
