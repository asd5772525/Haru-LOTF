import { describe, expect, it } from 'vitest'

import { interestOf, xpNeeded } from './economy'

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
})
