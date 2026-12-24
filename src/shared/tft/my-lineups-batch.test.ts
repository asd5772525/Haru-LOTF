import { describe, expect, it } from 'vitest'

import {
  type SortableLineup,
  addDismissed,
  emptyDismissed,
  isDismissed,
  moveInOrder,
  normalizeSort,
  parseDismissed,
  removeDismissed,
  sortMyLineupsBy,
  tierRank,
  toggleAll
} from './my-lineups-batch'

const L = (id: string, extra: Partial<SortableLineup> = {}): SortableLineup => ({
  id,
  name: id,
  code: `02${id}TFTSet19`,
  createdAt: Number(id.replace(/\D/g, '')) || 0,
  ...extra
})
const ids = (xs: SortableLineup[]) => xs.map((x) => x.id)

describe('my lineups sort', () => {
  const list = [
    L('a1', { name: '爵士阿狸', tier: 'A级', author: '小鱼一图流', publishedAt: 50 }),
    L('b2', { name: '安妮', tier: 'S级', author: '兔顶之弈', publishedAt: 10 }),
    L('c3', { name: '薇恩', author: '' }),
    L('d4', { name: '凯南', tier: 'A+', pinned: true, publishedAt: 5 })
  ]
  it('pinned first, then by key', () => {
    expect(ids(sortMyLineupsBy(list, 'created-desc'))).toEqual(['d4', 'c3', 'b2', 'a1'])
    expect(ids(sortMyLineupsBy(list, 'created-asc'))).toEqual(['d4', 'a1', 'b2', 'c3'])
    expect(ids(sortMyLineupsBy(list, 'published'))).toEqual(['d4', 'a1', 'b2', 'c3'])
    expect(ids(sortMyLineupsBy(list, 'tier'))).toEqual(['d4', 'b2', 'a1', 'c3'])
    expect(ids(sortMyLineupsBy(list, 'source'))).toEqual(['d4', 'b2', 'a1', 'c3'])
    expect(sortMyLineupsBy(list, 'name')[0].id).toBe('d4')
  })
  it('manual order: saved ids, new ones first, legacy order fallback', () => {
    expect(ids(sortMyLineupsBy(list, 'manual', ['c3', 'a1']))).toEqual(['d4', 'b2', 'c3', 'a1'])
    expect(ids(sortMyLineupsBy(list, 'manual'))).toEqual(['d4', 'a1', 'b2', 'c3'])
  })
  it('tier rank', () => {
    expect(tierRank('S级')).toBeLessThan(tierRank('A+'))
    expect(tierRank('A+')).toBeLessThan(tierRank('A级'))
    expect(tierRank('T0')).toBe(tierRank('S'))
    expect(tierRank('SS')).toBeLessThan(tierRank('S'))
    expect(tierRank('未分档')).toBe(99)
  })
  it('normalizes stored sort', () => {
    expect(normalizeSort('tier')).toBe('tier')
    expect(normalizeSort('x')).toBe('manual')
  })
  it('drag reorder', () => {
    expect(moveInOrder(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c'])
    expect(moveInOrder(['a', 'b', 'c', 'd'], 'a', 'c', false)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveInOrder(['a', 'b'], 'a', 'a')).toEqual(['a', 'b'])
    expect(moveInOrder(['a', 'b'], 'x', 'a')).toEqual(['a', 'b'])
  })
})

describe('dismissed (no re-import after delete / clear)', () => {
  it('adds, checks and removes by code or article key', () => {
    let s = addDismissed(emptyDismissed(), [
      { code: ' 02abcTFTSet19 ', articleKey: 'sn1' },
      { code: '02defTFTSet19' }
    ])
    expect(isDismissed(s, { code: '02abcTFTSet19' })).toBe(true)
    expect(isDismissed(s, { articleKey: 'sn1' })).toBe(true)
    expect(isDismissed(s, { code: '02zzzTFTSet19', articleKey: 'sn2' })).toBe(false)
    s = addDismissed(s, [{ code: '02abcTFTSet19' }])
    expect(s.codes).toHaveLength(2)
    s = removeDismissed(s, { code: '02abcTFTSet19', articleKey: 'sn1' })
    expect(isDismissed(s, { code: '02abcTFTSet19', articleKey: 'sn1' })).toBe(false)
    expect(parseDismissed(JSON.stringify(s))).toEqual(s)
    expect(parseDismissed('garbage')).toEqual(emptyDismissed())
  })
  it('select all toggles', () => {
    expect([...toggleAll(new Set(), ['a', 'b'])]).toEqual(['a', 'b'])
    expect([...toggleAll(new Set(['a', 'b']), ['a', 'b'])]).toEqual([])
    expect([...toggleAll(new Set(['a']), ['a', 'b'])]).toEqual(['a', 'b'])
  })
})
