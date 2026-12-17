import { describe, expect, it } from 'vitest'

import { interestOf, planLevels, spendableKeepingInterest, xpNeeded } from './economy'

describe('tft economy', () => {
  it('computes interest with the 5 gold cap', () => {
    expect(interestOf(9)).toBe(0)
    expect(interestOf(32)).toBe(3)
    expect(interestOf(80)).toBe(5)
  })

  it('computes XP to a target level', () => {
    expect(xpNeeded(7, 0, 8)).toBe(60)
    expect(xpNeeded(7, 20, 9)).toBe(108)
    expect(xpNeeded(8, 0, 12)).toBe(136)
  })

  it('plans gold for each level', () => {
    const [to8, to9] = planLevels(7, 22, 50)
    expect(to8).toMatchObject({
      targetLevel: 8,
      xpNeeded: 38,
      goldNeeded: 40,
      goldNeededNextRound: 36
    })
    expect(to8.goldLeft).toBe(10)
    expect(to8.interestAfter).toBe(1)
    expect(to9.affordable).toBe(false)
  })

  it('tells how much can be spent without losing interest', () => {
    expect(spendableKeepingInterest(54)).toBe(4)
    expect(spendableKeepingInterest(73)).toBe(23)
    expect(spendableKeepingInterest(7)).toBe(7)
  })
})
