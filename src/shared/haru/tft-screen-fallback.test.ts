import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type FallbackProbe, TftScreenFallback } from './tft-screen-fallback'

const AFK = { kind: 'party', name: 'AFK_CHECK' } as const
const found = (x = 960, y = 680): FallbackProbe => ({ kind: 'found', x, y, score: 0.9, winW: 1920, detail: 'ok' })
const none: FallbackProbe = { kind: 'none', detail: 'no button' }

function make(probes: FallbackProbe[] | (() => FallbackProbe), enabled = true) {
  const clicks: [number, number][] = []
  const logs: string[] = []
  let baselines = 0
  let probeN = 0
  const fb = new TftScreenFallback({
    isEnabled: () => enabled,
    probe: async () => {
      probeN++
      if (typeof probes === 'function') return probes()
      return probes.shift() ?? none
    },
    click: async (x, y) => {
      clicks.push([x, y])
      return { ok: true, detail: 'SendInput' }
    },
    captureBaseline: () => baselines++,
    log: (m) => logs.push(m)
  })
  return { fb, clicks, logs, probes: () => probeN, baselines: () => baselines }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('TftScreenFallback', () => {
  it('POST 成功：2 秒后看画面，按钮连续两次在同一位置 → 点一次；点后消失 → 停', async () => {
    const h = make([found(), found(962, 681), none])
    h.fb.onLogEvent(AFK)
    h.fb.onAcceptResult({ ok: true })
    await vi.advanceTimersByTimeAsync(1999)
    expect(h.probes()).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(h.probes()).toBe(1)
    expect(h.clicks).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(350)
    expect(h.clicks).toEqual([[962, 681]])
    await vi.advanceTimersByTimeAsync(1200)
    expect(h.fb.active).toBe(false)
    expect(h.logs.join('\n')).toMatch(/按钮已消失/)
  })

  it('POST 失败 / 没会话 → 立刻看画面', async () => {
    const h = make([found(), found()])
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(300)
    h.fb.onAcceptResult({ ok: false, noSession: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(h.probes()).toBe(1)
    await vi.advanceTimersByTimeAsync(350)
    expect(h.clicks).toHaveLength(1)
  })

  it('每个 AFK_CHECK 最多点 2 次', async () => {
    const h = make(() => found())
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(9000)
    expect(h.clicks).toHaveLength(2)
    expect(h.fb.active).toBe(false)
  })

  it('CHAMPION_SELECT / Joining / 新 MATCHMAKING / LogExit 都会停', async () => {
    for (const ev of [
      { kind: 'party', name: 'CHAMPION_SELECT' },
      { kind: 'joining' },
      { kind: 'party', name: 'MATCHMAKING' },
      { kind: 'exit' }
    ] as const) {
      const h = make(() => found())
      h.fb.onLogEvent(AFK)
      await vi.advanceTimersByTimeAsync(1000)
      h.fb.onLogEvent(ev)
      await vi.advanceTimersByTimeAsync(9000)
      expect(h.probes()).toBe(0)
      expect(h.clicks).toHaveLength(0)
    }
  })

  it('点之前位置跳了 → 不点，重新确认', async () => {
    const h = make([found(500, 700), found(1400, 700), found(1400, 702)])
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(2000 + 350)
    expect(h.clicks).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(350)
    expect(h.clicks).toEqual([[1400, 702]])
  })

  it('9.5 秒窗口过了就停；一直没按钮不点', async () => {
    const h = make(() => none)
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(h.clicks).toHaveLength(0)
    expect(h.fb.active).toBe(false)
    expect(h.probes()).toBeLessThanOrEqual(10)
  })

  it('没找到窗口 / 最小化 → 记下来并停', async () => {
    const h = make([{ kind: 'minimized', detail: 'iconic' }])
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(2000)
    expect(h.fb.active).toBe(false)
    expect(h.logs.join('\n')).toMatch(/最小化/)
  })

  it('开关关着：不看画面、不截基准', async () => {
    const h = make(() => found(), false)
    h.fb.onLogEvent({ kind: 'lobby', state: 'Matchmaking' })
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(h.probes()).toBe(0)
    expect(h.baselines()).toBe(0)
  })

  it('开始排队时截基准画面', () => {
    const h = make([])
    h.fb.onLogEvent({ kind: 'lobby', state: 'Matchmaking' })
    h.fb.onLogEvent({ kind: 'party', name: 'MATCHMAKING' })
    expect(h.baselines()).toBe(2)
  })

  it('同一个确认框重复 AFK_CHECK 不重新计时', async () => {
    const h = make(() => none)
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(1500)
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(500)
    expect(h.probes()).toBe(1)
  })
})

describe('TftScreenFallback 1.6.41', () => {
  it('窗口没通过云顶客户端核对（untrusted）→ 立即停止，不再截图、不点', async () => {
    const h = make([{ kind: 'untrusted', detail: '签名者「Foo」不是 Riot / 腾讯' }, found(), found()])
    h.fb.onLogEvent(AFK)
    await vi.advanceTimersByTimeAsync(2000)
    expect(h.probes()).toBe(1)
    expect(h.fb.active).toBe(false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.probes()).toBe(1)
    expect(h.clicks).toHaveLength(0)
    expect(h.logs.join('\n')).toMatch(/核对/)
  })

  it('对局开始 / 退出时丢掉内存里的截图', () => {
    const released: string[] = []
    const fb = new TftScreenFallback({
      isEnabled: () => true,
      probe: async () => none,
      click: async () => ({ ok: true, detail: '' }),
      releaseCaptures: (r) => released.push(r),
      log: () => {}
    })
    fb.onLogEvent({ kind: 'joining' } as any)
    fb.onLogEvent({ kind: 'exit' } as any)
    fb.onLogEvent({ kind: 'party', name: 'CHAMPION_SELECT' } as any)
    expect(released).toHaveLength(3)
    // 回到排队不丢（需要基准画面）
    fb.onLogEvent({ kind: 'party', name: 'MATCHMAKING' } as any)
    expect(released).toHaveLength(3)
  })
})
