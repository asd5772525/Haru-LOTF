import { AxiosError } from 'axios'
import { describe, expect, it } from 'vitest'

import { createZmHttp, shouldRetryZm } from './zm-http'

/** 用自定义 adapter 模拟掌盟：前 n 次按 fail 失败，之后成功 */
function withAdapter(fail: (config: any) => any, times: number) {
  const http = createZmHttp()
  let calls = 0
  http.defaults.adapter = async (config: any) => {
    calls++
    if (calls <= times) throw fail(config)
    return { data: { result: 0 }, status: 200, statusText: 'OK', headers: {}, config }
  }
  return { http, calls: () => calls }
}

const netErr = (config: any) => new AxiosError('socket hang up', 'ECONNRESET', config, {})
const httpErr = (status: number) => (config: any) =>
  new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, {}, {
    status,
    statusText: '',
    headers: {},
    config,
    data: null
  } as any)

describe('zm http instance (1.6.42 review 4)', () => {
  it('retries POST on network errors (up to 3 times)', async () => {
    const { http, calls } = withAdapter(netErr, 2)
    const r = await http.post('https://mlol.qt.qq.com/go/exploit/proxy', { a: 1 })
    expect(r.data.result).toBe(0)
    expect(calls()).toBe(3)
  }, 10000)

  it('retries 429 and gives up after 3 retries', async () => {
    const { http, calls } = withAdapter(httpErr(429), 10)
    await expect(http.post('https://x/proxy', {})).rejects.toBeTruthy()
    expect(calls()).toBe(4)
  }, 15000)

  it('does not retry 500 / 4xx / timeouts', async () => {
    for (const f of [httpErr(500), httpErr(403), (c: any) => new AxiosError('timeout', 'ECONNABORTED', c, {})]) {
      const { http, calls } = withAdapter(f, 10)
      await expect(http.post('https://x/proxy', {})).rejects.toBeTruthy()
      expect(calls()).toBe(1)
    }
  })

  it('condition', () => {
    expect(shouldRetryZm(httpErr(429)({}) as AxiosError)).toBe(true)
    expect(shouldRetryZm(httpErr(502)({}) as AxiosError)).toBe(false)
  })
})
