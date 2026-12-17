import { describe, expect, it } from 'vitest'

import { buildHaruItemSet, isHaruItemSet, mergeHaruItemSet } from './item-sets'

describe('haru item sets', () => {
  const groups = [
    { title: '鞋', items: [3020, 3020, 3158] },
    { title: '核心', items: [6655, 0, 3089] },
    { title: '空', items: [] }
  ]

  it('builds one set for the champion, dedupes items, drops empty groups', () => {
    const s = buildHaruItemSet({ championId: 103, championName: '阿狸', groups, sourceLabel: '国服大乱斗' })!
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
    const s = buildHaruItemSet({ championId: 1, championName: 'x', groups: [{ title: 'a', items: [1] }], mapItem: (i) => i + 1000 })!
    expect(s.blocks[0].items[0].id).toBe('1001')
    expect(buildHaruItemSet({ championId: 1, championName: 'x', groups: [{ title: 'a', items: [] }] })).toBeNull()
    expect(buildHaruItemSet({ championId: 0, championName: 'x', groups })).toBeNull()
  })

  it('replaces only Haru-owned sets and keeps the user sets', () => {
    const user = { uid: 'u1', title: '我的亚索', blocks: [] } as any
    const oldHaru = { uid: 'x', title: '[Haru] 盖伦', blocks: [] } as any
    const oldHaru2 = { uid: 'haru-86', title: '改了名字', blocks: [] } as any
    const set = buildHaruItemSet({ championId: 103, championName: '阿狸', groups })!
    const merged = mergeHaruItemSet({ accountId: 7, itemSets: [user, oldHaru, oldHaru2], timestamp: 1 }, set, 99)
    expect(merged.accountId).toBe(7)
    expect(merged.timestamp).toBe(99)
    expect(merged.itemSets.map((s) => s.title)).toEqual(['[Haru] 阿狸', '我的亚索'])
    expect(isHaruItemSet(user)).toBe(false)
    expect(isHaruItemSet(oldHaru2)).toBe(true)
    expect(mergeHaruItemSet(null, set).itemSets).toHaveLength(1)
  })
})
