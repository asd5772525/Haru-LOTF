import { describe, expect, it } from 'vitest'

import fixture from './fixture-hextech-103.json'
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
