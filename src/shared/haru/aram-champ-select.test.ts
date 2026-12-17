import { describe, expect, it } from 'vitest'

import { csOnChampion, csOnManualTab, initialCsView, myChampSelectChampionId } from './aram-champ-select'

const session = (selfChamp: number, pickChamp = 0) => ({
  localPlayerCellId: 2,
  myTeam: [
    { cellId: 1, championId: 10 },
    { cellId: 2, championId: selfChamp }
  ],
  actions: pickChamp ? [[{ actorCellId: 2, type: 'pick', championId: pickChamp, completed: true }]] : []
})

describe('myChampSelectChampionId', () => {
  it('prefers my team entry (updated after bench swap / reroll) over a stale pick action', () => {
    expect(myChampSelectChampionId(session(103, 86), 86)).toBe(103)
  })
  it('falls back to current-champion, then pick action', () => {
    expect(myChampSelectChampionId(session(0, 86), 55)).toBe(55)
    expect(myChampSelectChampionId(session(0, 86), null)).toBe(86)
    expect(myChampSelectChampionId(session(0), undefined)).toBeNull()
    expect(myChampSelectChampionId(null, 7)).toBe(7)
  })
})

describe('champ select → build view', () => {
  it('jumps when a champion is assigned', () => {
    const r = csOnChampion(initialCsView(), true, 103)
    expect(r.jump).toBe(true)
  })
  it('does not jump without champion or outside champ select (and resets)', () => {
    expect(csOnChampion(initialCsView(), true, null).jump).toBe(false)
    const r = csOnChampion({ tab: 'build', manualFor: 5 }, false, 103)
    expect(r).toEqual({ state: { tab: 'pick', manualFor: null }, jump: false })
  })
  it('stays on build when swapping champions on the build tab', () => {
    expect(csOnChampion({ tab: 'build', manualFor: null }, true, 86).jump).toBe(false)
  })
  it('respects a manual return to pick for that champion, but jumps again after a swap / reroll', () => {
    const st = csOnManualTab({ tab: 'build', manualFor: null }, 'pick', 103)
    expect(st).toEqual({ tab: 'pick', manualFor: 103 })
    expect(csOnChampion(st, true, 103).jump).toBe(false)
    expect(csOnChampion(st, true, 86).jump).toBe(true)
  })
})
