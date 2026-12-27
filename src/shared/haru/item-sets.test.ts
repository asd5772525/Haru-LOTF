import { describe, expect, it } from 'vitest'

import {
  HARU_SORTRANK_BASE,
  buildHaruItemSet,
  clampItemSetLimit,
  haruAssociatedMaps,
  haruItemSetSortrank,
  isHaruItemSet,
  mergeHaruItemSets,
  uniqueTitles
} from './item-sets'

describe('haru item sets', () => {
  const groups = [
    { title: '鞋', items: [3020, 3020, 3158] },
    { title: '核心', items: [6655, 0, 3089] },
    { title: '空', items: [] }
  ]

  it('builds one set for the champion, dedupes items, drops empty groups', () => {
    const s = buildHaruItemSet({
      championId: 103,
      championName: '阿狸',
      groups,
      sourceLabel: '国服大乱斗'
    })!
    expect(s.title).toBe('[Haru] 阿狸 · 国服大乱斗')
    expect(s.uid).toBe('haru-103')
    expect(s.associatedChampions).toEqual([103])
    expect(s.blocks.map((b) => b.type)).toEqual(['鞋', '核心'])
    expect(s.blocks[0].items).toEqual([
      { id: '3020', count: 1 },
      { id: '3158', count: 1 }
    ])
    expect(s.blocks[1].items.map((i) => i.id)).toEqual(['6655', '3089'])
  })

  it('maps item ids and returns null when nothing to write', () => {
    const s = buildHaruItemSet({
      championId: 1,
      championName: 'x',
      groups: [{ title: 'a', items: [1] }],
      mapItem: (i) => i + 1000
    })!
    expect(s.blocks[0].items[0].id).toBe('1001')
    expect(
      buildHaruItemSet({ championId: 1, championName: 'x', groups: [{ title: 'a', items: [] }] })
    ).toBeNull()
    expect(buildHaruItemSet({ championId: 0, championName: 'x', groups })).toBeNull()
  })

  it('replaces only Haru-owned sets and keeps the user sets', () => {
    const user = { uid: 'u1', title: '我的亚索', blocks: [] } as any
    const oldHaru = { uid: 'x', title: '[Haru] 盖伦', blocks: [] } as any
    const oldHaru2 = { uid: 'haru-86', title: '改了名字', blocks: [] } as any
    const set = buildHaruItemSet({ championId: 103, championName: '阿狸', groups })!
    const merged = mergeHaruItemSets(
      { accountId: 7, itemSets: [user, oldHaru, oldHaru2], timestamp: 1 },
      [set],
      99
    )
    expect(merged.itemSets.map((s) => s.title).filter((t) => !t.startsWith('[Haru]'))).toEqual([
      '我的亚索'
    ])
    expect(isHaruItemSet(user)).toBe(false)
    expect(isHaruItemSet(oldHaru2)).toBe(true)
  })

  it('1.6.40: writes several variants with map + uid suffix, replaces every old Haru set', () => {
    const user = { uid: 'u1', title: '我的厄运小姐', blocks: [] } as any
    const oldHaru = { uid: 'haru-103', title: '[Haru] 阿狸 · 国服大乱斗', blocks: [] } as any
    const mk = (label: string, i: number) =>
      buildHaruItemSet({
        championId: 21,
        championName: '厄运小姐',
        groups,
        sourceLabel: label,
        uidSuffix: String(i + 1),
        associatedMaps: [12],
        sortrank: i
      })
    const sets = ['AP 法强', 'AD 暴击', 'AD 穿甲'].map(mk)
    expect(sets[0]!.uid).toBe('haru-21-1')
    expect(sets[1]!.title).toBe('[Haru] 厄运小姐 · AD 暴击')
    expect(sets[2]!.associatedMaps).toEqual([12])
    expect(sets[2]!.sortrank).toBe(2)
    const merged = mergeHaruItemSets({ itemSets: [oldHaru, user] }, [...sets, sets[0], null], 5)
    expect(merged.itemSets.map((s) => s.title)).toEqual([
      '[Haru] 厄运小姐 · AP 法强',
      '[Haru] 厄运小姐 · AD 暴击',
      '[Haru] 厄运小姐 · AD 穿甲',
      '我的厄运小姐'
    ])
  })

  it('1.6.44: sortrank is descending — first (recommended) variant ranks highest, above hand-made sets', () => {
    const ranks = [0, 1, 2, 3, 4].map(haruItemSetSortrank)
    expect(ranks[0]).toBe(HARU_SORTRANK_BASE)
    for (let i = 1; i < ranks.length; i++) expect(ranks[i]).toBeLessThan(ranks[i - 1])
    expect(ranks[4]).toBeGreaterThan(1000)
    expect(haruItemSetSortrank(-1)).toBe(HARU_SORTRANK_BASE)
    expect(haruItemSetSortrank(NaN)).toBe(HARU_SORTRANK_BASE)
    // 默认（不传 sortrank）也是最高
    const s = buildHaruItemSet({ championId: 1, championName: 'x', groups })!
    expect(s.sortrank).toBe(HARU_SORTRANK_BASE)
    // 按客户端规则（降序）排，第一套在最前，用户自己的页（sortrank 0）在后
    const sets = [0, 1, 2].map((i) =>
      buildHaruItemSet({
        championId: 1,
        championName: 'x',
        groups,
        sourceLabel: `v${i}`,
        uidSuffix: String(i + 1),
        sortrank: haruItemSetSortrank(i)
      })!
    )
    const all = [{ title: 'mine', sortrank: 0 }, ...sets.slice().reverse()]
    expect(all.sort((a, b) => b.sortrank - a.sortrank).map((x) => x.title)).toEqual([
      '[Haru] x · v0',
      '[Haru] x · v1',
      '[Haru] x · v2',
      'mine'
    ])
  })

  it('1.6.44: ARAM-like maps associate both 12 and 14; other maps only themselves; none = any map', () => {
    expect(haruAssociatedMaps(12)).toEqual([12, 14])
    expect(haruAssociatedMaps(14)).toEqual([12, 14])
    expect(haruAssociatedMaps(11)).toEqual([11])
    expect(haruAssociatedMaps(21)).toEqual([21])
    expect(haruAssociatedMaps(null)).toEqual([])
    expect(haruAssociatedMaps(0)).toEqual([])
  })

  it('clamps the per-champion limit and dedupes titles', () => {
    expect(clampItemSetLimit(0)).toBe(1)
    expect(clampItemSetLimit(9)).toBe(5)
    expect(clampItemSetLimit('2')).toBe(2)
    expect(clampItemSetLimit(undefined)).toBe(3)
    expect(uniqueTitles(['AP 法强', 'AP 法强', 'AD'])).toEqual(['AP 法强', 'AP 法强 2', 'AD'])
  })
})
