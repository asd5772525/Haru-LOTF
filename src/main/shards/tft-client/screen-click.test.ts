import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp' },
  desktopCapturer: { getSources: vi.fn(async () => []) },
  nativeImage: { createFromBitmap: vi.fn() }
}))
vi.mock('@main/native', () => ({ getTftWindowApi: () => null }))

import { TFT_PROCESS_NAMES, TftScreenClicker } from './screen-click'

const RECT = { left: 100, top: 50, width: 1920, height: 1080 }

function facts(over: Record<string, unknown> = {}) {
  return {
    ok: true as const,
    hwnd: 1234,
    pid: 42,
    name: 'TFTTencentClient',
    exe: 'TFTTencentClient.exe',
    pathOk: true,
    signed: true,
    signer: 'Tencent Technology (Shenzhen) Company Limited',
    cls: 'UnrealWindow',
    owned: false,
    visible: true,
    cloaked: false,
    iconic: false,
    foreground: true,
    rect: RECT,
    client: RECT,
    dpi: 96,
    count: 1,
    ...over
  }
}

function makeApi() {
  return {
    findTftWindow: vi.fn(async (_names: string[]) => facts()),
    verifyTftWindow: vi.fn(() => true),
    grabTftRegion: vi.fn(async (o: any) => ({
      ok: true as const,
      width: o.area.width,
      height: o.area.height,
      bgra: Buffer.alloc(o.area.width * o.area.height * 4, 128)
    })),
    clickTftWindow: vi.fn(async () => ({
      ok: true as const,
      method: 'SendInput',
      switchedFocus: false,
      restoredFocus: false,
      cursorRestored: [1, 2] as [number, number]
    }))
  }
}

describe('TftScreenClicker native bridge (1.6.43)', () => {
  it('is unsupported (fallback disabled) when the native TFT functions are missing', async () => {
    const log = vi.fn()
    const c = new TftScreenClicker(log, () => false, () => null, 'win32')
    expect(c.supported).toBe(false)
    expect(c.unavailableReason).toMatch(/akari-tools-win64\.node/)
    expect(await c.findWindow()).toBeNull()
    expect(await c.click(10, 10)).toMatchObject({ ok: false })
    // logs the missing native functions only once
    void c.supported
    expect(log.mock.calls.filter(([m]) => String(m).includes('screen fallback: disabled'))).toHaveLength(1)
  })

  it('is unsupported off Windows even if an api is provided', () => {
    const c = new TftScreenClicker(() => {}, () => false, () => makeApi(), 'linux')
    expect(c.supported).toBe(false)
    expect(c.unavailableReason).toBe('仅 Windows 支持')
  })

  it('maps findTftWindow results and passes the process name list', async () => {
    const api = makeApi()
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    expect(c.supported).toBe(true)
    expect(c.unavailableReason).toBeNull()
    const w = await c.findWindow()
    expect(api.findTftWindow).toHaveBeenCalledWith([...TFT_PROCESS_NAMES])
    expect(w).toMatchObject({ hwnd: 1234, pid: 42, cls: 'UnrealWindow' })
    expect(w).not.toHaveProperty('ok')
  })

  it('returns null when the native find fails or throws', async () => {
    const api = makeApi()
    api.findTftWindow.mockResolvedValueOnce({ ok: false, error: 'nowindow' } as any)
    api.findTftWindow.mockRejectedValueOnce(new Error('boom'))
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    expect(await c.findWindow()).toBeNull()
    expect(await c.findWindow()).toBeNull()
  })

  it('probe captures only the accept region through grabTftRegion (window mode first)', async () => {
    const api = makeApi()
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    const p = await c.probe()
    expect(api.grabTftRegion).toHaveBeenCalled()
    const opts = api.grabTftRegion.mock.calls[0][0]
    expect(opts).toMatchObject({ hwnd: 1234, pid: 42, mode: 'window', rect: RECT })
    expect(opts.area.width).toBeLessThan(RECT.width)
    expect(opts.area.height).toBeLessThan(RECT.height)
    // flat grey frame: no button found, nothing to click
    expect(p.kind).toBe('none')
  })

  it('refuses an untrusted window without capturing', async () => {
    const api = makeApi()
    api.findTftWindow.mockResolvedValue(facts({ signed: false }))
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    const p = await c.probe()
    expect(p.kind).toBe('untrusted')
    expect(api.grabTftRegion).not.toHaveBeenCalled()
  })

  it('click needs a verified window and forwards to clickTftWindow', async () => {
    const api = makeApi()
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    expect(await c.click(500, 500)).toMatchObject({ ok: false, detail: 'no verified window' })
    await c.probe()
    const r = await c.click(500.4, 499.6)
    expect(api.clickTftWindow).toHaveBeenCalledWith({ hwnd: 1234, pid: 42, x: 500, y: 500, rect: RECT })
    expect(r.ok).toBe(true)
    expect(r.detail).toContain('SendInput (native)')
  })

  it('reports a native click failure', async () => {
    const api = makeApi()
    api.clickTftWindow.mockResolvedValueOnce({ ok: false, error: 'another window covers the button' } as any)
    const c = new TftScreenClicker(() => {}, () => false, () => api, 'win32')
    await c.probe()
    expect(await c.click(500, 500)).toEqual({ ok: false, detail: 'another window covers the button' })
  })
})
