import { describe, expect, it } from 'vitest'

import { isEvenVersion, needsVersionPraise, versionPraiseMatches } from './version-praise-gate'

describe('version praise gate (1.6.53)', () => {
  it('even patch versions only', () => {
    expect(isEvenVersion('1.6.54')).toBe(true)
    expect(isEvenVersion('1.6.53')).toBe(false)
    expect(isEvenVersion('1.6.50-beta')).toBe(true)
    expect(isEvenVersion('')).toBe(false)
  })
  it('once per version', () => {
    expect(needsVersionPraise('1.6.54', null)).toBe(true)
    expect(needsVersionPraise('1.6.54', '1.6.54')).toBe(false)
    expect(needsVersionPraise('1.6.56', '1.6.54')).toBe(true)
    expect(needsVersionPraise('1.6.55', null)).toBe(false)
  })
  it('phrase ignores spaces and case', () => {
    expect(versionPraiseMatches('我承认haru真帅')).toBe(true)
    expect(versionPraiseMatches(' 我承认 Haru 真帅 ')).toBe(true)
    expect(versionPraiseMatches('我承认ＨＡＲＵ真帅')).toBe(true)
    expect(versionPraiseMatches('我觉得Haru真帅')).toBe(false)
  })
})
