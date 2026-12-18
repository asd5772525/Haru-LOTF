import { describe, expect, it } from 'vitest'

import { worldOfGameMode } from './modes'

describe('worldOfGameMode', () => {
  it('special modes belong to the aram world (champ-select build view)', () => {
    expect(worldOfGameMode('URF')).toBe('aram')
    expect(worldOfGameMode('ONEFORALL')).toBe('aram')
    expect(worldOfGameMode('CHERRY')).toBeNull()
    expect(worldOfGameMode('CLASSIC')).toBeNull()
    expect(worldOfGameMode('TFT')).toBe('tft')
  })
})
