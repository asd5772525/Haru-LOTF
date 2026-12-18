import { describe, expect, it, vi } from 'vitest'

import {
  abortableSleep,
  createFriendLastGameLoader,
  isAbortLikeError,
  isRateLimitError
} from './last-game-loader'

describe('好友最后对局加载器', () => {
  it('识别限流 / 取消错误', () => {
    expect(isRateLimitError({ response: { status: 429 } })).toBe(true)
    expect(isRateLimitError({ status: 429 })).toBe(true)
    expect(isRateLimitError(new Error('Request failed with status code 429'))).toBe(true)
    expect(isRateLimitError(new Error('Too Many Requests'))).toBe(true)
    expect(isRateLimitError({ response: { status: 404 } })).toBe(false)
    expect(isRateLimitError(undefined)).toBe(false)
    expect(isAbortLikeError({ name: 'CanceledError' })).toBe(true)
    expect(isAbortLikeError(new Error('x'))).toBe(false)
  })

  it('逐个请求、两次之间有间隔，跳过重复和已查过的', async () => {
    const calls: string[] = []
    const sleep = vi.fn(async (_ms: number, _signal: AbortSignal) => {})
    const loader = createFriendLastGameLoader({
      fetchLastGameDate: async (p) => {
        calls.push(p)
        return p === 'a' ? 100 : null
      },
      delayMs: 300,
      sleep
    })
    const got: [string, number | null][] = []
    const r = await loader.loadBatch(['a', 'b', 'a', '', 'c'], {
      isAlreadyLoaded: (p) => p === 'b',
      onItemResult: (p, d) => got.push([p, d])
    })
    expect(r).toEqual({ status: 'completed', completed: 2, total: 2 })
    expect(calls).toEqual(['a', 'c'])
    expect(got).toEqual([
      ['a', 100],
      ['c', null]
    ])
    expect(sleep).toHaveBeenCalledTimes(1)
    expect(sleep.mock.calls[0][0]).toBe(300)
  })

  it('遇到 429 整批立即停止', async () => {
    const calls: string[] = []
    const loader = createFriendLastGameLoader({
      fetchLastGameDate: async (p) => {
        calls.push(p)
        if (p === 'b') throw { response: { status: 429 } }
        return 1
      },
      sleep: async () => {}
    })
    const r = await loader.loadBatch(['a', 'b', 'c'])
    expect(r).toEqual({ status: 'rate-limited', completed: 1, total: 3 })
    expect(calls).toEqual(['a', 'b'])
  })

  it('其他错误跳过这一个，继续下一个', async () => {
    const loader = createFriendLastGameLoader({
      fetchLastGameDate: async (p) => {
        if (p === 'a') throw new Error('500')
        return 2
      },
      sleep: async () => {}
    })
    const done: string[] = []
    const r = await loader.loadBatch(['a', 'b'], { onItemResult: (p) => done.push(p) })
    expect(r.status).toBe('completed')
    expect(done).toEqual(['b'])
  })

  it('取消：正在进行的请求收到 abort，批次返回 aborted', async () => {
    let seen: AbortSignal | null = null
    const loader = createFriendLastGameLoader({
      fetchLastGameDate: (_p, signal) =>
        new Promise((_, reject) => {
          seen = signal
          signal.addEventListener('abort', () => reject({ name: 'CanceledError' }))
        }),
      sleep: async () => {}
    })
    const p = loader.loadBatch(['a', 'b'])
    await Promise.resolve()
    loader.cancelAll()
    expect((seen as AbortSignal | null)?.aborted).toBe(true)
    expect((await p).status).toBe('aborted')
  })

  it('单个查询：限流 / 成功', async () => {
    const loader = createFriendLastGameLoader({
      fetchLastGameDate: async (p) => {
        if (p === 'x') throw new Error('429')
        return 5
      }
    })
    expect(await loader.loadSingle('x')).toEqual({ status: 'rate-limited' })
    expect(await loader.loadSingle('y')).toEqual({ status: 'loaded', lastGameDate: 5 })
  })

  it('abortableSleep 被取消时立即返回', async () => {
    const c = new AbortController()
    const t0 = Date.now()
    const p = abortableSleep(10_000, c.signal)
    c.abort()
    await p
    expect(Date.now() - t0).toBeLessThan(1000)
  })
})
