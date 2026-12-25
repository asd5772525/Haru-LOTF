import heroFixture from '@shared/tencent/fixture-aram-hero-rank.json'
import fixture from '@shared/tencent/fixture-hextech-103.json'
import { describe, expect, it, vi } from 'vitest'

import { TencentDataMain } from './index'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('axios', () => ({ default: { get } }))
// 1.6.42：掌盟请求走专用实例（zm-http.ts）
vi.mock('./zm-http', () => ({ createZmHttp: () => ({ get, post }) }))
const { userData } = vi.hoisted(() => {
  const os = require('node:os')
  const fs = require('node:fs')
  const path = require('node:path')
  return { userData: fs.mkdtempSync(path.join(os.tmpdir(), 'haru-tencent-')) }
})
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('../ipc', () => ({ AkariIpcMain: class {} }))
vi.mock('../logger-factory', () => ({ LoggerFactoryMain: class {}, AkariLogger: class {} }))

function create() {
  const handlers: Record<string, Function> = {}
  const ipc = { onCall: (_ns: string, fn: string, cb: Function) => (handlers[fn] = cb) }
  const logger = { warn: vi.fn(), info: vi.fn() }
  const shard = new TencentDataMain(ipc as any, { create: () => logger } as any)
  return { shard, handlers, logger }
}

// 1.6.57：版本数据（versionlist / hex_*）在测试里返回空，只数日榜请求
const calls = (k: string) => get.mock.calls.filter((c) => String(c[0]).includes(k)).length
const withNoHex = (impl: (url: string) => any) => (url: string) =>
  url.includes('versionlist') ? Promise.resolve({ data: { code: 0, data: [] } }) : impl(url)

describe('TencentDataMain', () => {
  it('serves the augment rank over IPC and caches it', async () => {
    get.mockImplementation(withNoHex(() => Promise.resolve({ data: fixture })))
    const { shard, handlers } = create()
    await shard.onInit()
    const r = await handlers.getHextechAugmentRank({}, 103)
    expect(r.augments[0].id).toBe(1030)
    await handlers.getHextechAugmentRank({}, 103)
    expect(calls('fuwen_hero_rank')).toBe(1)
    expect(get.mock.calls.find((c) => String(c[0]).includes('fuwen_hero_rank'))![0]).toContain('championid=103')
  })

  it('returns null on network errors and bad ids', async () => {
    get.mockReset()
    get.mockRejectedValue(new Error('offline'))
    const { shard, logger } = create()
    expect(await shard.getHextechAugmentRank(1)).toBeNull()
    expect(logger.warn).toHaveBeenCalled()
    expect(await shard.getHextechAugmentRank(-1)).toBeNull()
  })

  it('falls back to earlier dates for the hero rank', async () => {
    get.mockReset()
    let n = 0
    get.mockImplementation(
      withNoHex(() => Promise.resolve({ data: n++ === 0 ? { code: 0, data: null } : heroFixture }))
    )
    const { shard, handlers } = create()
    await shard.onInit()
    const r = await handlers.getAramHeroRank({})
    expect(r.heroes[0].championId).toBe(4)
    expect(calls('fuwen_aram_hero_rank')).toBe(2)
    await shard.getAramHeroRank()
    expect(calls('fuwen_aram_hero_rank')).toBe(2)
  })

  it('falls back to the disk cache when offline', async () => {
    vi.useFakeTimers()
    get.mockReset()
    get.mockResolvedValue({ data: fixture })
    const a = create()
    await a.shard.onInit()
    await a.shard.getHextechAugmentRank(103)
    await vi.advanceTimersByTimeAsync(3500)
    vi.useRealTimers()
    await new Promise((r) => setTimeout(r, 50))

    get.mockReset()
    get.mockRejectedValue(new Error('offline'))
    const b = create()
    await b.shard.onInit()
    ;(b.shard as any)._cache.forEach((v: any) => (v.at = 0))
    const r = await b.shard.getHextechAugmentRank(103)
    expect(r?.stale).toBe(true)
    expect(r?.augments[0].id).toBe(1030)
  })
})
