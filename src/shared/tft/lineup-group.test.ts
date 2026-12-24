import { describe, expect, it } from 'vitest'

import { groupLineupsByCode, heroSetKey, normalizeTeamCode } from './lineup-group'

interface L {
  id: string
  code?: string
  heroes?: string[]
  q?: number
  t?: number
}

const opts = {
  keys: (l: L) => ({ code: l.code, heroIds: l.heroes }),
  rating: (l: L) => l.q ?? 0,
  time: (l: L) => l.t ?? 0
}

describe('lineup-group', () => {
  it('normalizes codes and hero sets', () => {
    expect(normalizeTeamCode('  02ABC  ')).toBe('02abc')
    expect(normalizeTeamCode(undefined)).toBe('')
    expect(heroSetKey(['b', 'a', 'b'])).toBe('a,b')
    expect(heroSetKey(['a'])).toBe('')
    expect(heroSetKey(null)).toBe('')
  })

  it('collapses same code (case / whitespace insensitive) and keeps everything', () => {
    const items: L[] = [
      { id: '1', code: '02AbC', q: 1 },
      { id: '2', code: 'x' },
      { id: '3', code: ' 02abc ', q: 3 }
    ]
    const g = groupLineupsByCode(items, opts)
    expect(g).toHaveLength(2)
    expect(g[0].best.id).toBe('3')
    expect(g[0].others.map((x) => x.id)).toEqual(['1'])
    expect(g[1].best.id).toBe('2')
    const all = g.flatMap((x) => [x.best, ...x.others]).map((x) => x.id).sort()
    expect(all).toEqual(['1', '2', '3'])
  })

  it('matches by champion set when code formats differ, transitively', () => {
    const items: L[] = [
      { id: 'a', code: 'AAA', heroes: ['h1', 'h2', 'h3'] },
      { id: 'b', heroes: ['h3', 'h1', 'h2'], t: 5 },
      { id: 'c', code: 'aaa' },
      { id: 'd', heroes: ['h1', 'h2'] }
    ]
    const g = groupLineupsByCode(items, opts)
    expect(g).toHaveLength(2)
    expect(g[0].best.id).toBe('b') // 同评级时最新的
    expect(g[0].others.map((x) => x.id)).toEqual(['a', 'c'])
    expect(g[1].best.id).toBe('d')
  })

  it('ties fall back to original order; empty keys never merge', () => {
    const items: L[] = [{ id: 'x' }, { id: 'y' }, { id: 'z', heroes: ['one'] }, { id: 'w', heroes: ['one'] }]
    const g = groupLineupsByCode(items, opts)
    expect(g.map((x) => x.best.id)).toEqual(['x', 'y', 'z', 'w'])
    expect(g.every((x) => x.others.length === 0)).toBe(true)
  })

  it('group position follows the earliest member', () => {
    const items: L[] = [
      { id: 'p', code: 'k1' },
      { id: 'q', code: 'k2' },
      { id: 'r', code: 'K1', q: 9 }
    ]
    const g = groupLineupsByCode(items, opts)
    expect(g.map((x) => x.best.id)).toEqual(['r', 'q'])
  })
})
