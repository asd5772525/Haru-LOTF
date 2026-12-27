import { describe, expect, it } from 'vitest'

import {
  formatCstDate,
  isWithinMaxAge,
  lineupFreshness,
  normalizeMaxAge,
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
  it('only marks stale before the patch release (no more 14-day rule)', () => {
    expect(lineupFreshness('2026-12-16 11:16:16', { patchStartAt: patch, now }).stale).toBe(false)
    const s = lineupFreshness('2026-12-09 13:54:30', { patchStartAt: patch, patchVersion: '19.2', now })
    expect(s.stale).toBe(true)
    expect(s.reason).toContain('19.2')
    expect(lineupFreshness('2026-11-20 10:00:00', { now }).stale).toBe(false)
    expect(lineupFreshness('2026-12-10 10:00:00', { now }).stale).toBe(false)
    expect(lineupFreshness(null).date).toBe('')
  })
  it('max-age window (default 7 days, 0 = unlimited)', () => {
    // 2026-12-16 17:59 北京时间
    const at = Date.parse('2026-12-16T17:59:00+08:00')
    // 没日期（手动粘贴阵容码）不丢
    expect(isWithinMaxAge(null, 7, at)).toBe(true)
    expect(isWithinMaxAge(Date.parse('2026-12-01T00:00:00+08:00'), 7, at)).toBe(false)
    expect(normalizeMaxAge('14')).toBe(14)
    expect(normalizeMaxAge('0')).toBe(0)
    expect(normalizeMaxAge('5')).toBe(7)
    expect(normalizeMaxAge(null)).toBe(7)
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
