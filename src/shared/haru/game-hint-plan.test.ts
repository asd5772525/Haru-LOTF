import { describe, expect, it } from 'vitest'

import { type HintItemPlan, planProgress, planTags } from './game-hint'

const items = (...ids: number[]) => ids.map((id) => ({ id, name: `#${id}` }))
const plan = (...sets: { kind?: string; ids: number[] }[]): HintItemPlan => {
  const tags = planTags(sets.map((s) => s.kind))
  return {
    championId: 1,
    plans: sets.map((s, i) => ({
      tag: tags[i].tag,
      label: s.kind ?? '',
      offMeta: tags[i].offMeta,
      items: items(...s.ids)
    }))
  }
}

describe('1.6.80 跟随「已买件数最多」的那套出装', () => {
  it('三套里跟已买最多的那套，和购买顺序无关', () => {
    const p = plan(
      { kind: 'ap', ids: [1, 2, 3] },
      { kind: 'ap', ids: [4, 5, 6] },
      { kind: 'tank', ids: [7, 8, 9] }
    )
    expect(planProgress(p, [])!.active).toBe(0)
    expect(planProgress(p, [5])!.active).toBe(1)
    expect(planProgress(p, [9, 7, 5])!.active).toBe(2)
    expect(planProgress(p, [7, 9, 5])!.tag).toBe('邪修')
  })
  it('一样多时取靠前的', () => {
    const p = plan({ kind: 'ap', ids: [1, 2] }, { kind: 'ap', ids: [3, 4] })
    expect(planProgress(p, [2, 3])!.active).toBe(0)
  })
  it('共用的装备算进每一套；全买齐 next 为空', () => {
    const p = plan({ kind: 'ap', ids: [1, 2, 3] }, { kind: 'tank', ids: [1, 4] })
    const r = planProgress(p, [1, 4])!
    expect(r.options.map((o) => o.ownedCount)).toEqual([1, 2])
    expect(r.active).toBe(1)
    expect(r.next).toBeNull()
  })
  it('空的套跳过，不影响选择', () => {
    const p = plan({ kind: 'ap', ids: [] }, { kind: 'ap', ids: [1, 2] })
    const r = planProgress(p, [1])!
    expect(r.options).toHaveLength(1)
    expect(r.next?.id).toBe(2)
  })
  it('没有已买信息时按第一套', () => {
    expect(planProgress(plan({ ids: [1] }, { ids: [2] }), undefined)!.active).toBe(0)
  })
})

describe('1.6.80 邪修判定（和第一套类型不同）', () => {
  it('同类型按 A/B/C，不同类型叫邪修', () => {
    expect(planTags(['crit', 'crit', 'crit']).map((t) => t.tag)).toEqual(['A', 'B', 'C'])
    expect(planTags(['crit', 'ap', 'crit']).map((t) => t.tag)).toEqual(['A', '邪修', 'B'])
    expect(planTags(['tank', 'ap', 'crit']).filter((t) => t.offMeta)).toHaveLength(2)
  })
  it('第一套就是主流，永远不是邪修；类型不明不算邪修', () => {
    expect(planTags(['ap'])[0]).toEqual({ tag: 'A', offMeta: false })
    expect(planTags([undefined, 'ap']).map((t) => t.offMeta)).toEqual([false, false])
    expect(planTags(['ap', undefined]).map((t) => t.offMeta)).toEqual([false, false])
    expect(planTags([])).toEqual([])
  })
})
