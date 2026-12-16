import { describe, expect, it } from 'vitest'

import { newMemo, runesChangedByUser, sameSet, spellsChangedByUser } from './auto-loadout'

describe('aram auto loadout', () => {
  it('spells', () => {
    const m = newMemo(1)
    expect(spellsChangedByUser(m, [4, 32])).toBe(false)
    m.spells = [4, 32]
    expect(spellsChangedByUser(m, [32, 4])).toBe(false)
    expect(spellsChangedByUser(m, [4, 14])).toBe(true)
    expect(sameSet([1, 2], [2, 1])).toBe(true)
  })
  it('runes', () => {
    const m = newMemo(1)
    expect(runesChangedByUser(m, null)).toBe(false)
    m.runePageId = 5
    m.runeSig = '1,2,3'
    expect(runesChangedByUser(m, { id: 5, selectedPerkIds: [1, 2, 3] })).toBe(false)
    expect(runesChangedByUser(m, { id: 6, selectedPerkIds: [1, 2, 3] })).toBe(true)
    expect(runesChangedByUser(m, { id: 5, selectedPerkIds: [1, 2, 4] })).toBe(true)
  })
})
