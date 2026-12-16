import { describe, expect, it } from 'vitest'

import { agoText, explainAcceptFailure, lcuLight, tftLight } from './hint-status'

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
