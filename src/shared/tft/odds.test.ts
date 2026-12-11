import { describe, expect, it } from 'vitest'

import { DEFAULT_SHOP_ODDS, calculateRoll, canThreeStar, slotProbability } from './odds'

const base = {
  level: 8,
  cost: 4,
  owned: 0,
  takenByOthers: 0,
  sameCostTakenOthers: 0,
  distinctChampions: 14,
  gold: 0,
  target: 3
}

describe('shop odds', () => {
  it('every level sums to 100', () => {
    for (const row of Object.values(DEFAULT_SHOP_ODDS)) {
      expect(row.reduce((a, b) => a + b, 0)).toBe(100)
    }
  })

  it('slot probability is cost odds times share of the pool', () => {
    expect(slotProbability(30, 10, 140)).toBeCloseTo(0.3 * (10 / 140))
    expect(slotProbability(30, 0, 140)).toBe(0)
  })

  it('remaining and possibility account for copies held by others', () => {
    const r = calculateRoll({ ...base, takenByOthers: 3, owned: 0, target: 9 })
    expect(r.remaining).toBe(7)
    expect(r.possible).toBe(false)
    expect(r.successChance).toBe(0)
    expect(r.expectedGold).toBe(Infinity)
  })

  it('zero gold means zero chance unless already done', () => {
    expect(calculateRoll(base).successChance).toBe(0)
    expect(calculateRoll({ ...base, owned: 3 }).successChance).toBe(1)
  })

  it('more gold never lowers the chance, and stays within 0..1', () => {
    let last = 0
    for (const gold of [10, 20, 40, 60, 100]) {
      const r = calculateRoll({ ...base, gold })
      expect(r.successChance).toBeGreaterThanOrEqual(last)
      expect(r.successChance).toBeLessThanOrEqual(1)
      last = r.successChance
    }
    expect(last).toBeGreaterThan(0.5)
  })

  it('contested units are harder to hit', () => {
    const free = calculateRoll({ ...base, gold: 50 })
    const contested = calculateRoll({ ...base, gold: 50, takenByOthers: 4 })
    expect(contested.successChance).toBeLessThan(free.successChance)
    expect(contested.expectedGold).toBeGreaterThan(free.expectedGold)
  })

  it('a unit that cannot appear at this level is impossible to hit', () => {
    const r = calculateRoll({ ...base, level: 4, cost: 5, gold: 100 })
    expect(r.slotChance).toBe(0)
    expect(r.successChance).toBe(0)
  })

  it('three star check', () => {
    expect(canThreeStar(4, 0, 0)).toBe(true)
    expect(canThreeStar(4, 2, 2)).toBe(false)
    expect(canThreeStar(5, 3, 0)).toBe(true)
    expect(canThreeStar(5, 0, 1)).toBe(false)
  })
})
