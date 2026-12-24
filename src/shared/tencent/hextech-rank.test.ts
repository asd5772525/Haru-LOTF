import { describe, expect, it } from 'vitest'

import fixture from './fixture-hextech-103.json'
import { pickFieldPayload } from './field-payload'
import { parseTencentHextechRank } from './hextech-rank'

describe('tencent hextech augment rank', () => {
  it('parses the live response for Ahri (103)', () => {
    const r = parseTencentHextechRank(fixture, 103)!
    expect(r).not.toBeNull()
    expect(r.augments.length).toBeGreaterThan(30)
    expect(r.augments[0]).toMatchObject({ id: 1030, tier: 0 })
    expect(new Set(r.augments.map((a) => a.id)).size).toBe(r.augments.length)
    // 评级单调不降
    for (let i = 1; i < r.augments.length; i++) {
      expect(r.augments[i].tier).toBeGreaterThanOrEqual(r.augments[i - 1].tier)
    }
    expect(r.augments.every((a) => a.pickRate >= 0 && a.pickRate <= 1)).toBe(true)
    // 1.6.45：品质来自 augment_json
    expect(r.augments.find((a) => a.id === 1030)!.rarity).toBe('kPrismatic')
    expect(r.augments.find((a) => a.id === 2132)!.rarity).toBe('kGold')
    expect(r.v).toBe(2)
    const sk = r.build!.skills![0]
    expect(sk.main).toEqual(['Q', 'E', 'W'])
    expect(sk.pickRate).toBeCloseTo(0.372)
    expect(sk.levels.slice(0, 6)).toEqual(['Q', 'W', 'E', 'Q', 'Q', 'R'])
  })

  it('falls back to per-rarity segments', () => {
    const raw = {
      code: 0,
      data: {
        _fieldValues: {
          x: JSON.stringify({
            augment_json_irank:
              'kGold:1|1|11|kGold|0.2|A#2|1|12|kGold|0.1|B&kPrismatic:1|1|13|kPrismatic|0.3|S'
          })
        }
      }
    }
    expect(parseTencentHextechRank(raw, 1)!.augments.map((a) => a.id)).toEqual([13, 11, 12])
  })

  it('returns null on errors or empty payloads', () => {
    expect(parseTencentHextechRank({ code: -1 }, 1)).toBeNull()
    expect(parseTencentHextechRank({ code: 0, data: {} }, 1)).toBeNull()
    expect(parseTencentHextechRank(null, 1)).toBeNull()
  })
})

describe('parseTencentAramBuild', () => {
  it('parses shoes, cores, single items and full builds from the fixture', () => {
    const r = parseTencentHextechRank(fixture, 103)!
    expect(r.build!.shoes[0]).toEqual({ id: 3020, pickRate: 0.4074, winRate: 0.5138 })
    expect(r.build!.cores[0]).toEqual({ ids: [6655, 4645, 3089], pickRate: 0.1543, winRate: 0.5287 })
    expect(r.build!.items[0]).toEqual({ id: 4645, pickRate: 0.775, winRate: 0.5186 })
    expect(r.build!.full[0].ids).toEqual([3020, 3089, 3135, 4645, 4646, 6655])
    expect(r.build!.full[0].winRate).toBeCloseTo(0.4923)
  })
})

describe('field payload by key (1.6.42 review 3)', () => {
  it('finds augment_json_irank in the second field', () => {
    const real = Object.values((fixture as any).data._fieldValues)[0] as string
    const raw = {
      code: 0,
      data: {
        _fieldValues: {
          R00001: JSON.stringify({ something_else: '1', dtstatdate: '20261201' }),
          R15318: real
        }
      }
    }
    const r = parseTencentHextechRank(raw, 103)!
    expect(r).not.toBeNull()
    expect(r.augments[0]).toMatchObject({ id: 1030, tier: 0 })
  })

  it('falls back to the first field when none has the key, and skips bad JSON', () => {
    expect(pickFieldPayload({ data: { _fieldValues: { a: '{bad', b: '{"x":1}' } } }, 'listcollect')).toEqual({ x: 1 })
    expect(pickFieldPayload({ data: { _fieldValues: { a: '{"x":1}', b: '{"listcollect":"y"}' } } }, 'listcollect')).toEqual({
      listcollect: 'y'
    })
    expect(pickFieldPayload({ data: {} }, 'x')).toBeNull()
  })
})
