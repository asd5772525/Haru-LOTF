import type { UxCommandLine } from '@shared/shards/league-client-ux'
import { describe, expect, it, vi } from 'vitest'

import { LcConnectingLoop, type LcConnectingLoopHost } from './connecting-loop'

function client(pid: number): UxCommandLine {
  return {
    pid,
    port: 50000 + pid,
    authToken: `t-${pid}`,
    certificate: 'c',
    region: 'TENCENT',
    rsoPlatformId: 'HN1',
    riotClientPort: 1,
    riotClientAuthToken: 'r'
  }
}

function harness(launched: number[] = []) {
  let target: UxCommandLine | null = null
  let connected: UxCommandLine | null = null
  const errors: string[] = []
  const host: LcConnectingLoopHost & { launched: number[] } = {
    launched,
    getTarget: () => target,
    setTarget: (c) => {
      target = c
    },
    isLaunched: (pid) => host.launched.includes(pid),
    connect: vi.fn(async (c: UxCommandLine) => {
      connected = c
    }),
    isConnected: () => connected !== null,
    disconnect: vi.fn(() => {
      connected = null
    }),
    forgetLastConnected: vi.fn(async () => {}),
    onError: (e) => errors.push((e as Error).message),
    sleep: vi.fn(async () => {}),
    retryInterval: 2000
  }
  return {
    host,
    errors,
    setConnected: (c: UxCommandLine | null) => {
      connected = c
    },
    loop: new LcConnectingLoop(host),
    get target() {
      return target
    },
    get connected() {
      return connected
    }
  }
}

describe('LcConnectingLoop（移植 LeagueAkari 699df2a）', () => {
  it('非 ECONNREFUSED 错误：清空 connectingClient（以前会一直停在“连接中”）', async () => {
    const h = harness([1])
    ;(h.host.connect as any).mockRejectedValueOnce(
      new Error('WebSocket unexpected response: 403 Forbidden')
    )
    h.host.setTarget(client(1))
    await h.loop.run()
    expect(h.target).toBeNull()
    expect(h.errors).toEqual(['WebSocket unexpected response: 403 Forbidden'])
    expect(h.host.forgetLastConnected).not.toHaveBeenCalled()
    expect(h.loop.running).toBe(false)
  })

  it('恢复上次连接失败：删掉 lastConnectedClient 缓存', async () => {
    const h = harness([])
    ;(h.host.connect as any).mockRejectedValueOnce(new Error('timeout'))
    h.loop.oneAttempt = true
    h.loop.resuming = true
    h.host.setTarget(client(9))
    await h.loop.run()
    expect(h.host.forgetLastConnected).toHaveBeenCalledTimes(1)
    expect(h.target).toBeNull()
    expect(h.loop.oneAttempt).toBe(false)
    expect(h.loop.resuming).toBe(false)
  })

  it('ECONNREFUSED：等待后重试，直到连上', async () => {
    const h = harness([1])
    const refused = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' })
    ;(h.host.connect as any).mockRejectedValueOnce(refused).mockRejectedValueOnce(refused)
    h.host.setTarget(client(1))
    await h.loop.run()
    expect(h.host.connect).toHaveBeenCalledTimes(3)
    expect(h.host.sleep).toHaveBeenCalledTimes(2)
    expect(h.connected?.pid).toBe(1)
    expect(h.target).toBeNull()
  })

  it('仅一次的尝试遇到 ECONNREFUSED：结束并清空', async () => {
    const h = harness([])
    ;(h.host.connect as any).mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'ECONNREFUSED' })
    )
    h.loop.oneAttempt = true
    h.host.setTarget(client(3))
    await h.loop.run()
    expect(h.host.connect).toHaveBeenCalledTimes(1)
    expect(h.target).toBeNull()
  })

  it('失败的那次尝试期间换了新目标：继续连新目标，不把它清掉', async () => {
    const h = harness([1, 2])
    ;(h.host.connect as any).mockImplementationOnce(async () => {
      h.host.setTarget(client(2))
      throw new Error('403')
    })
    h.host.setTarget(client(1))
    await h.loop.run()
    expect(h.host.connect).toHaveBeenCalledTimes(2)
    expect(h.connected?.pid).toBe(2)
    expect(h.target).toBeNull()
  })

  it('旧目标连上时目标已换：断开旧的，连新的', async () => {
    const h = harness([1, 2])
    ;(h.host.connect as any).mockImplementationOnce(async (c: UxCommandLine) => {
      h.setConnected(c)
      h.host.setTarget(client(2))
    })
    h.host.setTarget(client(1))
    await h.loop.run()
    expect(h.host.disconnect).toHaveBeenCalledTimes(1)
    expect(h.host.connect).toHaveBeenCalledTimes(2)
    expect(h.connected?.pid).toBe(2)
    expect(h.target).toBeNull()
  })

  it('目标不在启动列表里（且不是仅一次）：清空', async () => {
    const h = harness([])
    h.host.setTarget(client(5))
    await h.loop.run()
    expect(h.host.connect).not.toHaveBeenCalled()
    expect(h.target).toBeNull()
  })

  it('同时只跑一个循环', async () => {
    const h = harness([1])
    let release!: () => void
    ;(h.host.connect as any).mockImplementationOnce(() => new Promise<void>((r) => (release = r)))
    h.host.setTarget(client(1))
    const a = h.loop.run()
    await h.loop.run() // 立即返回
    expect(h.host.connect).toHaveBeenCalledTimes(1)
    release()
    await a
    expect(h.target).toBeNull()
  })
})
