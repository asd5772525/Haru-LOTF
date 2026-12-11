import heroFixture from '@shared/tencent/fixture-aram-hero-rank.json'
import fixture from '@shared/tencent/fixture-hextech-103.json'
import { describe, expect, it, vi } from 'vitest'

import { TencentDataMain } from './index'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('axios', () => ({ default: { get } }))
vi.mock('../ipc', () => ({ AkariIpcMain: class {} }))
vi.mock('../logger-factory', () => ({ LoggerFactoryMain: class {}, AkariLogger: class {} }))

function create() {
  const handlers: Record<string, Function> = {}
  const ipc = { onCall: (_ns: string, fn: string, cb: Function) => (handlers[fn] = cb) }
  const logger = { warn: vi.fn(), info: vi.fn() }
  const shard = new TencentDataMain(ipc as any, { create: () => logger } as any)
  return { shard, handlers, logger }
}

describe('TencentDataMain', () => {
  it('serves the augment rank over IPC and caches it', async () => {
    get.mockResolvedValue({ data: fixture })
    const { shard, handlers } = create()
    await shard.onInit()
    const r = await handlers.getHextechAugmentRank({}, 103)
    expect(r.augments[0].id).toBe(1030)
    await handlers.getHextechAugmentRank({}, 103)
    expect(get).toHaveBeenCalledTimes(1)
    expect(get.mock.calls[0][0]).toContain('championid=103')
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
    get
      .mockResolvedValueOnce({ data: { code: 0, data: null } })
      .mockResolvedValueOnce({ data: heroFixture })
    const { shard, handlers } = create()
    await shard.onInit()
    const r = await handlers.getAramHeroRank({})
    expect(r.heroes[0].championId).toBe(4)
    expect(get).toHaveBeenCalledTimes(2)
    await shard.getAramHeroRank()
    expect(get).toHaveBeenCalledTimes(2)
  })
})
