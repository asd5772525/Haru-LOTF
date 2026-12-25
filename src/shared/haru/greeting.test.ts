import { describe, expect, it } from 'vitest'

import { GREETING_EASTER_EGG, GREETING_LINES, pickGreeting } from './voice-cues'

describe('pickGreeting', () => {
  it('never repeats the previous line', () => {
    for (let last = 0; last < GREETING_LINES.length; last++) {
      for (let k = 0; k < 50; k++) {
        const r = 0.1 + (k / 50) * 0.899
        expect(pickGreeting(last, () => r)).not.toBe(last)
      }
    }
  })

  it('plays the easter egg on a low roll, but not twice in a row', () => {
    expect(pickGreeting(0, () => 0.01)).toBe(GREETING_EASTER_EGG)
    expect(pickGreeting(GREETING_EASTER_EGG, () => 0.01)).not.toBe(GREETING_EASTER_EGG)
  })

  it('returns a valid index', () => {
    const v = pickGreeting(null, () => 0.999)
    expect(v).toBeGreaterThanOrEqual(0)
    expect(v).toBeLessThan(GREETING_LINES.length)
  })
})
