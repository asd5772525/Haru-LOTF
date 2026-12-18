import { describe, expect, it } from 'vitest'

import { TFT_TRACE_LINE_MAX, getTftAcceptTrace, pushTftAcceptTrace } from './accept-trace'

describe('云顶自动接受记录的上限（1.6.43）', () => {
  it('最多 300 条，单条截到 1000 字，令牌打码', () => {
    for (let i = 0; i < 350; i++) pushTftAcceptTrace(`line ${i}`)
    pushTftAcceptTrace(`Authorization: Bearer abc.def ${'x'.repeat(5000)}`)
    const t = getTftAcceptTrace()
    expect(t).toHaveLength(300)
    expect(t[0]).toContain('line 51')
    const last = t[t.length - 1]
    expect(last).toContain('Bearer ***')
    expect(last).not.toContain('abc.def')
    expect(last.length).toBeLessThan(TFT_TRACE_LINE_MAX + 30)
    expect(last).toMatch(/截断 \d+ 字/)
  })
})
