import { describe, expect, it } from 'vitest'

import {
  CHIME_ANY_GAP_MS,
  CHIME_MIN_GAP_MS,
  CHIME_MIN_OFFLINE_MS,
  CONNECT_SOUND_DURATION_MS,
  newChimeGate,
  stepChimeGate
} from './connect-chime'

describe('connect chime gate', () => {
  it('plays once on connect, not while staying connected', () => {
    let g = newChimeGate()
    let r = stepChimeGate(g, true, 1000)
    expect(r.play).toBe(true)
    g = r.gate
    r = stepChimeGate(g, true, 2000)
    expect(r.play).toBe(false)
  })

  it('does not replay on a quick reconnect / flapping', () => {
    let g = stepChimeGate(newChimeGate(), true, 0).gate
    g = stepChimeGate(g, false, 70_000).gate
    const r = stepChimeGate(g, true, 75_000) // offline 5 s
    expect(r.play).toBe(false)
  })

  it('replays after a real disconnect', () => {
    let g = stepChimeGate(newChimeGate(), true, 0).gate
    g = stepChimeGate(g, false, 100_000).gate
    expect(stepChimeGate(g, true, 200_000).play).toBe(true)
  })

  it('respects the minimum gap', () => {
    let g = stepChimeGate(newChimeGate(), true, 0).gate
    g = stepChimeGate(g, false, 1000).gate
    expect(stepChimeGate(g, true, 30_000, { minOfflineMs: 0 }).play).toBe(false)
  })

  it('starting disconnected does nothing', () => {
    expect(stepChimeGate(newChimeGate(), false, 0).play).toBe(false)
  })

  it('1.6.44: gaps stay longer than the ~3.9 s clip (no overlapping / restarted playback)', () => {
    expect(CHIME_ANY_GAP_MS).toBeGreaterThan(CONNECT_SOUND_DURATION_MS)
    expect(CHIME_MIN_GAP_MS).toBeGreaterThan(CONNECT_SOUND_DURATION_MS)
    expect(CHIME_MIN_OFFLINE_MS).toBeGreaterThan(CONNECT_SOUND_DURATION_MS)
  })
})
