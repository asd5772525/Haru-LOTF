import { describe, expect, it } from 'vitest'

import {
  isEvenVersion,
  localDay,
  needsVersionPraise,
  parseVersionPraisePass,
  serializeVersionPraisePass,
  versionPraiseMatches
} from './version-praise-gate'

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
  it('1.6.80：一天最多一次（今天在任何版本上过了就不问）', () => {
    const today = '2026-12-28'
    const passedToday = { version: '1.6.78', day: today }
    expect(needsVersionPraise('1.6.80', passedToday, today)).toBe(false)
    expect(needsVersionPraise('1.6.80', passedToday, '2026-12-29')).toBe(true)
    expect(needsVersionPraise('1.6.80', { version: '1.6.80', day: '2026-12-01' }, today)).toBe(
      false
    )
    expect(needsVersionPraise('1.6.81', { version: null, day: null }, today)).toBe(false)
    // 旧格式只有版本号：没有日期，照旧按版本判断
    expect(needsVersionPraise('1.6.80', '1.6.78', today)).toBe(true)
  })
  it('1.6.80：存储格式（兼容旧的纯版本号）', () => {
    expect(parseVersionPraisePass(null)).toEqual({ version: null, day: null })
    expect(parseVersionPraisePass('1.6.78')).toEqual({ version: '1.6.78', day: null })
    const p = { version: '1.6.80', day: '2026-12-28' }
    expect(parseVersionPraisePass(serializeVersionPraisePass(p))).toEqual(p)
    expect(parseVersionPraisePass('{"version":1}')).toEqual({ version: null, day: null })
    expect(localDay(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05')
    expect(localDay(new Date(2026, 0, 6, 0, 1).getTime())).toBe('2026-01-06')
  })
  it('phrase ignores spaces and case', () => {
    expect(versionPraiseMatches('我承认haru真帅')).toBe(true)
    expect(versionPraiseMatches(' 我承认 Haru 真帅 ')).toBe(true)
    expect(versionPraiseMatches('我承认ＨＡＲＵ真帅')).toBe(true)
    expect(versionPraiseMatches('我觉得Haru真帅')).toBe(false)
  })
})
