import { describe, expect, it } from 'vitest'

import { activityCounts, applyQuickFilter, deadlineTimeline, isQuickFilter, remainLabel } from './activity-board'

const NOW = Date.parse('2026-12-25T12:00:00+08:00')
const at = (h: number) => new Date(NOW + h * 3600000).toISOString()
const list = [
  { docId: 'a', endAt: at(30), freebie: { rewards: ['图标'] } }, // 1 天多，紧急
  { docId: 'b', endAt: at(24 * 10), freebie: null }, // 10 天
  { docId: 'c', endAt: null, freebie: { rewards: ['宝箱'] } }, // 无截止
  { docId: 'd', endAt: at(5), freebie: null } // 5 小时，紧急，已领
]
const claimed = new Set(['d'])

describe('activity-board（1.6.60）', () => {
  it('remainLabel', () => {
    expect(remainLabel(at(24 * 3 + 1), NOW)).toBe('剩 3 天')
    expect(remainLabel(at(5), NOW)).toBe('剩 5 小时')
    expect(remainLabel(at(0.2), NOW)).toBe('剩 12 分钟')
    expect(remainLabel(at(-1), NOW)).toBe('已结束')
  })

  it('计数：白嫖 / 未领取 / 即将截止只算没领的', () => {
    expect(activityCounts(list, claimed, NOW)).toEqual({ total: 4, free: 2, unclaimed: 3, soon: 1, claimed: 1 })
  })

  it('快捷筛选', () => {
    const ids = (f: Parameters<typeof applyQuickFilter>[1]) => applyQuickFilter(list, f, claimed, NOW).map((a) => a.docId)
    expect(ids('all')).toEqual(['a', 'b', 'c', 'd'])
    expect(ids('free')).toEqual(['a', 'c'])
    expect(ids('soon')).toEqual(['a'])
    expect(ids('unclaimed')).toEqual(['a', 'b', 'c'])
    expect(isQuickFilter('soon')).toBe(true)
    expect(isQuickFilter('x')).toBe(false)
  })

  it('截止时间线：去掉无截止和已领，按截止排序', () => {
    const rows = deadlineTimeline(list, claimed, NOW)
    expect(rows.map((r) => r.item.docId)).toEqual(['a', 'b'])
    expect(rows[0]).toMatchObject({ days: 1, urgent: true, remain: '剩 1 天' })
    expect(rows[1]).toMatchObject({ days: 10, urgent: false })
  })
})
