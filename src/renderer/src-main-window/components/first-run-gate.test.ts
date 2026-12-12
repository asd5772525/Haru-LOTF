import { describe, expect, it } from 'vitest'

import { consentPhraseMatches } from './first-run-gate'

describe('consentPhraseMatches', () => {
  it('requires the exact phrase, ignoring spaces', () => {
    expect(consentPhraseMatches(' 我同意并知悉风险 ', '我同意并知悉风险')).toBe(true)
    expect(consentPhraseMatches('我同意', '我同意并知悉风险')).toBe(false)
    expect(consentPhraseMatches('我觉得Ｈａｒｕ真帅', '我觉得Haru真帅')).toBe(true)
    expect(consentPhraseMatches('我觉得haru真帅', '我觉得Haru真帅')).toBe(false)
  })
})
