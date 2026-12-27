import { describe, expect, it } from 'vitest'

import { modeDataUsable, resolveBuildMode } from './build-modes'

describe('resolveBuildMode', () => {
  it('ARAM / KIWI use Howling Abyss (12)', () => {
    expect(resolveBuildMode('ARAM')).toMatchObject({ kind: 'aram', mapId: 12, opggMode: 'aram' })
    expect(resolveBuildMode('KIWI')).toMatchObject({
      kind: 'aram',
      mapId: 12,
      label: '海克斯大乱斗'
    })
  })

  it('URF / ARURF on Summoner’s Rift (11) with OP.GG urf', () => {
    expect(resolveBuildMode('URF', { queueId: 1900 })).toMatchObject({
      kind: 'special',
      mapId: 11,
      opggMode: 'urf',
      label: '无限火力'
    })
    expect(resolveBuildMode('URF', { queueId: 900 })).toMatchObject({
      label: '随机无限火力',
      opggMode: 'urf'
    })
  })

  it('session map id wins over the table', () => {
    expect(resolveBuildMode('ONEFORALL', { mapId: 11 })?.mapId).toBe(11)
    expect(resolveBuildMode('NEXUSBLITZ')?.mapId).toBe(21)
    expect(resolveBuildMode('ARAM', { mapId: 0 })?.mapId).toBe(12)
  })

  it('skips Arena / Swarm / TFT / normal SR / unknown', () => {
    for (const m of [
      'CHERRY',
      'STRAWBERRY',
      'TFT',
      'CLASSIC',
      'PRACTICETOOL',
      'SOMETHINGNEW',
      '',
      null,
      undefined
    ])
      expect(resolveBuildMode(m as any)).toBeNull()
  })
})

describe('modeDataUsable', () => {
  it('same season → usable (outdated flag past 2 patches)', () => {
    expect(modeDataUsable('16.24', '16.24')).toEqual({ usable: true, outdated: false })
    expect(modeDataUsable('16.04', '16.24')).toEqual({ usable: true, outdated: true })
  })
  it('older season → not usable', () => {
    expect(modeDataUsable('13.23', '16.24')).toEqual({ usable: false, outdated: true })
    expect(modeDataUsable(null, '16.24').usable).toBe(false)
  })
  it('unknown current version → trust the mode data', () => {
    expect(modeDataUsable('16.04', null).usable).toBe(true)
  })
})
