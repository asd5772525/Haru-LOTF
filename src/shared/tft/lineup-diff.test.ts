import { describe, expect, it } from 'vitest'

import {
  contentHash,
  diffLineups,
  hasLineupChanges,
  isOlderLineupCopy,
  lineupRefreshMessage,
  maxLineupUpdateTime
} from './lineup-diff'

const item = (id: string, update_time: string, extra: Record<string, unknown> = {}) => ({
  id,
  quality: 'S',
  update_time,
  detail: `{"line_name":"阵容${id}"}`,
  like: '0',
  ...extra
})
const raw = (...items: any[]) => ({ lineup_list: items })

describe('lineup-diff', () => {
  it('detects added / changed / removed by content, not by version fields', () => {
    const a = raw(item('1', '2026-12-09 11:00:00'), item('2', '2026-12-10 11:00:00'), item('3', '2026-12-01 10:00:00'))
    const b = raw(
      item('1', '2026-12-09 11:00:00'),
      item('2', '2026-12-16 11:16:16', { detail: '{"line_name":"阵容2改"}' }),
      item('4', '2026-12-16 10:00:00')
    )
    const d = diffLineups(a, b)
    expect(d).toMatchObject({ total: 3, added: 1, changed: 1, removed: 1, latest: '2026-12-16 11:16:16' })
    expect(d.changedIds.sort()).toEqual(['2', '4'])
    expect(hasLineupChanges(d)).toBe(true)
    expect(lineupRefreshMessage(d)).toBe('已更新 2 套（新增 1 / 变动 1 / 下架 1）')
  })

  it('content edit without update_time bump still counts as changed', () => {
    const a = raw(item('1', '2026-12-09 11:00:00'))
    const b = raw(item('1', '2026-12-09 11:00:00', { quality: 'A' }))
    expect(diffLineups(a, b).changed).toBe(1)
  })

  it('ignores like count / sort churn', () => {
    const a = raw(item('1', '2026-12-09 11:00:00'))
    const b = raw(item('1', '2026-12-09 11:00:00', { like: '99', sortID: '5' }))
    const d = diffLineups(a, b)
    expect(hasLineupChanges(d)).toBe(false)
    expect(lineupRefreshMessage(d)).toBe('已是最新（腾讯数据最近更新 2026-12-09 11:00）')
  })

  it('treats everything as added when there was no cache', () => {
    expect(diffLineups(null, raw(item('1', '2026-12-09 11:00:00')))).toMatchObject({ added: 1, total: 1 })
  })

  it('max update_time and stale CDN copy detection', () => {
    const cached = raw(item('1', '2026-12-16 11:16:16'), item('2', '2026-12-02 15:36:23'))
    const older = raw(item('1', '2026-12-11 12:00:43'))
    expect(maxLineupUpdateTime(cached)).toBe('2026-12-16 11:16:16')
    expect(isOlderLineupCopy(cached, older)).toBe(true)
    expect(isOlderLineupCopy(older, cached)).toBe(false)
    expect(isOlderLineupCopy(null, cached)).toBe(false)
  })

  it('content hash is stable and sensitive', () => {
    expect(contentHash({ a: 1 })).toBe(contentHash({ a: 1 }))
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }))
  })
})
