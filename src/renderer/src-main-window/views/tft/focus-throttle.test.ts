import { describe, expect, it } from 'vitest'

import { FOCUS_MIN_GAP, shouldCheckOnFocus } from './focus-throttle'

const MIN = 60 * 1000
const base = { now: 100 * MIN, hidden: false, inFlight: false, lastAttemptAt: null, lastCheckedAt: null }

describe('切回窗口检查云顶数据的 5 分钟节流（1.6.43）', () => {
  it('间隔是 5 分钟', () => {
    expect(FOCUS_MIN_GAP).toBe(5 * MIN)
  })

  it('从没查过时切回窗口就查', () => {
    expect(shouldCheckOnFocus(base)).toBe(true)
  })

  it('上次开始检查不到 5 分钟：跳过（失败的检查也算）', () => {
    expect(shouldCheckOnFocus({ ...base, lastAttemptAt: base.now - 4 * MIN })).toBe(false)
    expect(shouldCheckOnFocus({ ...base, lastAttemptAt: base.now - (5 * MIN - 1) })).toBe(false)
  })

  it('满 5 分钟再查', () => {
    expect(shouldCheckOnFocus({ ...base, lastAttemptAt: base.now - 5 * MIN })).toBe(true)
    expect(shouldCheckOnFocus({ ...base, lastAttemptAt: base.now - 30 * MIN })).toBe(true)
  })

  it('上次成功检查不到 5 分钟也跳过（取两者较晚的）', () => {
    expect(
      shouldCheckOnFocus({ ...base, lastAttemptAt: base.now - 20 * MIN, lastCheckedAt: base.now - 1 * MIN })
    ).toBe(false)
  })

  it('正在检查、或页面不可见时不查', () => {
    expect(shouldCheckOnFocus({ ...base, inFlight: true })).toBe(false)
    expect(shouldCheckOnFocus({ ...base, hidden: true })).toBe(false)
  })

  it('一连串 focus / visibilitychange 只触发一次', () => {
    let last: number | null = null
    let checks = 0
    for (let t = 0; t < 4 * MIN; t += 10 * 1000) {
      const now = base.now + t
      if (shouldCheckOnFocus({ ...base, now, lastAttemptAt: last })) {
        checks++
        last = now
      }
    }
    expect(checks).toBe(1)
  })
})
