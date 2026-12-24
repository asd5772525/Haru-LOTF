import { describe, expect, it } from 'vitest'

import detailRaw from './fixtures/zm-detail-vayne.json'
import {
  aggregateLineupAugments,
  extractLineupAugments,
  hasStats,
  parseZmAugmentRank,
  sortAugmentRows,
  visibleAugmentColumns,
  zmAugmentRankParams
} from './augment-rank'

describe('augment rank', () => {
  it('reports the login wall of tft_augment_rank (real 2026-12-18 response)', () => {
    const r = parseZmAugmentRank({ result: 101, msg: '访问受限', err_msg: '请求失败:not in white list, invalid acctype: ' })
    expect(r.rows).toEqual([])
    expect(r.error).toContain('访问受限')
  })
  it('parses a hero_rank-shaped response defensively', () => {
    const r = parseZmAugmentRank({
      result: 0,
      data: [{ augment_id: 'DA_X', avg_rank: '4.1', top1_cnt: '10', top4_cnt: '60', total: '100', unit_rate: '0.2', avg_rank_delta: '-0.1' }]
    })
    expect(r.rows[0]).toMatchObject({ id: 'DA_X', games: 100, avgRank: 4.1, top4: 0.6, top1: 0.1, pickRate: 0.2, trend: 0.1 })
  })
  it('params use YYYY-MM-DD and tier', () => {
    const p = zmAugmentRankParams('0', '19.2', Date.parse('2026-12-18T10:00:00+08:00'))
    expect(p).toMatchObject({ stime: '2026-12-15', etime: '2026-12-18', tier: 'MASTER', version: '19.2' })
  })
  it('aggregates augment_data from lineup details', () => {
    const a = extractLineupAugments(detailRaw)
    expect(a.length).toBe(5)
    const agg = aggregateLineupAugments([
      { games: 1000, augments: a },
      { games: 500, augments: [{ ...a[0], avgRank: 4, games: 100 }] }
    ])
    const first = agg.rows.find((r) => r.id === a[0].id)!
    expect(first.lineups).toBe(2)
    expect(first.games).toBe(a[0].games + 100)
    expect(first.avgRank).toBeCloseTo((a[0].games * a[0].avgRank! + 400) / (a[0].games + 100), 2)
    expect(first.top4).toBeNull()
    expect(agg.sample).toBe(1500)
  })
  it('sorts with nulls last', () => {
    const rows = [
      { id: 'a', games: 1, avgRank: 4, top4: null, top1: null, pickRate: null, trend: null },
      { id: 'b', games: 0, avgRank: null, top4: null, top1: null, pickRate: null, trend: null },
      { id: 'c', games: 2, avgRank: 3, top4: null, top1: null, pickRate: null, trend: null }
    ]
    expect(sortAugmentRows(rows, 'avgRank', false).map((r) => r.id)).toEqual(['c', 'a', 'b'])
    expect(sortAugmentRows(rows, 'avgRank', true).map((r) => r.id)).toEqual(['a', 'c', 'b'])
  })

  it('hides empty rows and columns (aggregate has no top4/top1/trend)', () => {
    const base = { top4: null, top1: null, trend: null }
    const rows = [
      { id: 'a', games: 120, avgRank: 3.2, pickRate: 0.1, stageAvg: [null, 3.1, 3.3] as [null, number, number], ...base },
      { id: 'b', games: 0, avgRank: null, pickRate: null, ...base }
    ]
    expect(rows.filter(hasStats).map((r) => r.id)).toEqual(['a'])
    expect(visibleAugmentColumns(rows.filter(hasStats))).toEqual({
      avgRank: true,
      top4: false,
      top1: false,
      pickRate: true,
      games: true,
      trend: false,
      stageAvg: true
    })
    // tft_augment_rank 回来后前四率 / 吃鸡率 / 趋势自动显示
    const full = [{ id: 'x', games: 9, avgRank: 4, top4: 0.5, top1: 0.1, pickRate: 0.2, trend: -0.1 }]
    expect(visibleAugmentColumns(full)).toMatchObject({ top4: true, top1: true, trend: true, stageAvg: false })
  })
})
