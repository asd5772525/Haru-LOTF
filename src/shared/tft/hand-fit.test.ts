import { describe, expect, it } from 'vitest'

import { handFitPercent, isMineLineupId, mineAsLineup } from './hand-fit'

describe('handFitPercent', () => {
  it('只选棋子按棋子算', () => {
    expect(
      handFitPercent({ matchedHeroes: 5, lineupHeroes: 9, itemMatches: 0, pickedHeroes: 5, pickedItems: 0 })
    ).toBe(56)
  })
  it('只选装备按装备算', () => {
    expect(
      handFitPercent({ matchedHeroes: 0, lineupHeroes: 8, itemMatches: 1, pickedHeroes: 0, pickedItems: 2 })
    ).toBe(50)
  })
  it('都选按 7:3 综合，且不超过 100', () => {
    expect(
      handFitPercent({ matchedHeroes: 8, lineupHeroes: 8, itemMatches: 5, pickedHeroes: 8, pickedItems: 2 })
    ).toBe(100)
    expect(
      handFitPercent({ matchedHeroes: 4, lineupHeroes: 8, itemMatches: 0, pickedHeroes: 4, pickedItems: 2 })
    ).toBe(35)
  })
})

describe('mineAsLineup', () => {
  it('转成成型阵容，id 带 mine: 前缀', () => {
    const l = mineAsLineup({ id: 'a1', name: '我的阿狸', heroIds: ['TFT_Ahri', 'TFT_Yuumi'] })
    expect(l.id).toBe('mine:a1')
    expect(isMineLineupId(l.id)).toBe(true)
    expect(l.heroes.map((h) => h.heroId)).toEqual(['TFT_Ahri', 'TFT_Yuumi'])
    expect(l.earlyHeroes).toEqual([])
  })
})
