import { describe, expect, it } from 'vitest'

import {
  formatCstDate,
  lineupFreshness,
  parseCstTime,
  parsePatchReleaseAt,
  tencentVideoUrl
} from './lineup-freshness'

const patch = Date.parse('2026-12-16T07:00:00+08:00')
const now = Date.parse('2026-12-16T14:00:00+08:00')

describe('lineup freshness', () => {
  it('parses CST times and formats dates', () => {
    expect(parseCstTime('2026-12-16 11:16:16')).toBe(Date.parse('2026-12-16T11:16:16+08:00'))
    expect(parseCstTime('')).toBeNull()
    expect(formatCstDate(Date.parse('2026-12-15T23:30:00+08:00'))).toBe('2026-12-15')
  })
  it('marks stale before patch or older than 14 days', () => {
    expect(lineupFreshness('2026-12-16 11:16:16', { patchStartAt: patch, now }).stale).toBe(false)
    const s = lineupFreshness('2026-12-09 13:54:30', { patchStartAt: patch, patchVersion: '19.2', now })
    expect(s.stale).toBe(true)
    expect(s.reason).toContain('19.2')
    expect(lineupFreshness('2026-11-20 10:00:00', { now }).stale).toBe(true)
    expect(lineupFreshness('2026-12-10 10:00:00', { now }).stale).toBe(false)
    expect(lineupFreshness(null).date).toBe('')
  })
  it('reads the release time from the patch notice', () => {
    expect(
      parsePatchReleaseAt('团队将于12月16日7:00-8:00进行停机更新', '2026-12-15 21:11:27')
    ).toBe(patch)
    expect(parsePatchReleaseAt('无', '2026-12-15 21:11:27')).toBeNull()
  })
  it('video url', () => {
    expect(tencentVideoUrl('f3379g920bi')).toBe('https://v.qq.com/x/page/f3379g920bi.html')
    expect(tencentVideoUrl('')).toBeNull()
  })
})
