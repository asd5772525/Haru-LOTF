import { describe, expect, it } from 'vitest'

import {
  createCueQueue,
  isAutoAcceptSuccess,
  launchCues,
  normalizeVoiceLevel,
  shouldAnnounceUpdate,
  voiceLevelAllows
} from './voice-cues'

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('voice cue queue (1.6.45)', () => {
  it('plays cues one after another, never overlapping', async () => {
    const log: string[] = []
    let release: (() => void)[] = []
    const q = createCueQueue(
      (c) =>
        new Promise<void>((r) => {
          log.push(`start:${c}`)
          release.push(() => {
            log.push(`end:${c}`)
            r()
          })
        }),
      () => 0
    )
    q.push('accept')
    q.push('praise')
    await tick()
    expect(log).toEqual(['start:accept'])
    release.shift()!()
    await tick()
    expect(log).toEqual(['start:accept', 'end:accept', 'start:praise'])
    release.shift()!()
    await tick()
    expect(q.pending()).toEqual([])
  })

  it('dedupes accept within 30 s (1.6.53), force bypasses', async () => {
    let t = 0
    const played: string[] = []
    const q = createCueQueue(
      async (c) => void played.push(c),
      () => t
    )
    expect(q.push('accept')).toBe(true)
    t = 4000
    expect(q.push('accept')).toBe(false)
    expect(q.push('accept', { force: true })).toBe(true)
    await tick()
    await tick()
    t = 20000
    expect(q.push('accept')).toBe(false)
    t = 34500
    expect(q.push('accept')).toBe(true)
    await tick()
    await tick()
    expect(played).toEqual(['accept', 'accept', 'accept'])
  })

  it('connect stays quiet right after another cue and repeats at most every 30 min (1.6.60)', async () => {
    let t = 0
    const played: string[] = []
    const q = createCueQueue(
      async (c) => void played.push(c),
      () => t
    )
    expect(q.push('praise')).toBe(true)
    await tick()
    t = 5000
    expect(q.push('connect')).toBe(false)
    t = 40000
    expect(q.push('connect')).toBe(true)
    await tick()
    t = 230000
    expect(q.push('connect')).toBe(false)
    t = 40000 + 30 * 60_000
    expect(q.push('connect')).toBe(true)
    await tick()
    expect(played).toEqual(['praise', 'connect', 'connect'])
  })

  it('keeps going after a failed play', async () => {
    const played: string[] = []
    const q = createCueQueue(async (c) => {
      if (c === 'update') throw new Error('no device')
      played.push(c)
    })
    q.push('update')
    q.push('praise')
    await tick()
    await tick()
    expect(played).toEqual(['praise'])
  })
})

describe('triggers (1.6.45)', () => {
  it('praise on every launch, once; upgrade launch does not double-play', () => {
    expect(
      launchCues('1.6.44', '1.6.45', { praise: true, alreadyPlayedThisLaunch: false })
    ).toEqual({
      cues: ['praise'],
      upgraded: true
    })
    expect(
      launchCues('1.6.45', '1.6.45', { praise: true, alreadyPlayedThisLaunch: false }).cues
    ).toEqual(['praise'])
    expect(
      launchCues(null, '1.6.45', { praise: true, alreadyPlayedThisLaunch: false }).upgraded
    ).toBe(false)
    expect(
      launchCues('1.6.44', '1.6.45', { praise: true, alreadyPlayedThisLaunch: true }).cues
    ).toEqual([])
    expect(
      launchCues('1.6.44', '1.6.45', { praise: false, alreadyPlayedThisLaunch: false }).cues
    ).toEqual([])
  })

  it('launch greeting plays at most once per 20 hours', () => {
    const now = 1_000_000_000_000
    const h = 60 * 60_000
    const base = { praise: true, alreadyPlayedThisLaunch: false, now }
    expect(launchCues('1.6.60', '1.6.60', { ...base, lastGreetingAt: now - 2 * h }).cues).toEqual(
      []
    )
    expect(launchCues('1.6.60', '1.6.60', { ...base, lastGreetingAt: now - 21 * h }).cues).toEqual([
      'praise'
    ])
    expect(launchCues('1.6.60', '1.6.60', { ...base, lastGreetingAt: null }).cues).toEqual([
      'praise'
    ])
  })

  it('LOL auto-accept success = response turns Accepted with auto accept on', () => {
    expect(isAutoAcceptSuccess('None', 'Accepted', true)).toBe(true)
    expect(isAutoAcceptSuccess('Accepted', 'Accepted', true)).toBe(false)
    expect(isAutoAcceptSuccess('None', 'Accepted', false)).toBe(false)
    expect(isAutoAcceptSuccess('None', 'Declined', true)).toBe(false)
  })

  it('announces a new version once', () => {
    expect(shouldAnnounceUpdate(true, '1.6.46', null)).toBe(true)
    expect(shouldAnnounceUpdate(true, '1.6.46', '1.6.46')).toBe(false)
    expect(shouldAnnounceUpdate(false, '1.6.46', null)).toBe(false)
  })
})

describe('1.6.65 voice level', () => {
  it('quiet only keeps key moments', () => {
    expect(voiceLevelAllows('quiet', 'accept')).toBe(true)
    expect(voiceLevelAllows('quiet', 'update')).toBe(true)
    expect(voiceLevelAllows('quiet', 'connect')).toBe(false)
    expect(voiceLevelAllows('quiet', 'praise')).toBe(false)
    expect(voiceLevelAllows('normal', 'connect')).toBe(true)
    expect(voiceLevelAllows('chatty', 'praise')).toBe(true)
    expect(normalizeVoiceLevel('x')).toBe('normal')
    expect(normalizeVoiceLevel('quiet')).toBe('quiet')
  })
})
