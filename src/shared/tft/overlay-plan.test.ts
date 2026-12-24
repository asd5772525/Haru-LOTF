import { describe, expect, it } from 'vitest'

import type { OverlayLineup } from './lineup-insights'
import { chaseTargets, craftPlan, tickProgress } from './overlay-plan'

const it_ = (key: string, a: string, b: string) => ({ name: key, image: '', key, formula: [a, b] })
const lineup = (name: string, heroes: any[]): OverlayLineup => ({ name, quality: 'S', tempo: '', heroes, savedAt: 0 })
const A = lineup('A', [
  { heroId: 'vayne', name: '薇恩', image: '', cost: 4, carry: true, star: 2, items: [it_('鬼索', 'bow', 'rod'), it_('轻语', 'bow', 'sword')] },
  { heroId: 'zac', name: '扎克', image: '', cost: 4, carry: false, star: 2, items: [it_('石像鬼', 'vest', 'cloak')] },
  { heroId: 'naer', name: '纳尔', image: '', cost: 1, carry: false, star: 3, items: [] }
])
const B = lineup('B', [{ heroId: 'ahri', name: '阿狸', image: '', cost: 4, carry: true, star: 2, items: [it_('蓝霸符', 'tear', 'tear')] }])

describe('overlay plan', () => {
  it('crafts by carry priority across two pinned lineups', () => {
    const r = craftPlan([A, B], { bow: 1, rod: 1, sword: 1, tear: 2, vest: 1 })
    expect(r.made.map((m) => m.item.key)).toEqual(['鬼索', '蓝霸符'])
    expect(r.made[1].lineup).toBe(1)
    expect(r.near.map((m) => m.item.key)).toEqual(['轻语', '石像鬼'])
    expect(r.near[1].miss).toEqual(['cloak'])
    expect(r.left).toEqual([{ key: 'sword', n: 1 }, { key: 'vest', n: 1 }])
  })
  it('progress and chase targets', () => {
    expect(tickProgress(A, ['vayne']).have).toBe(1)
    expect(tickProgress(A, ['vayne']).missing.map((h) => h.name)).toEqual(['扎克', '纳尔'])
    const c = chaseTargets(A)
    expect(c.map((x) => `${x.hero.name}${x.need}`)).toEqual(['薇恩3', '扎克3', '纳尔9'])
  })
})
