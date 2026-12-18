import { describe, expect, it } from 'vitest'

import { itemFamily, normalizeItemForMap, restoreRecipeId } from './item-map'

describe('normalizeItemForMap', () => {
  it('restores upgraded items to the buyable form (keeps prefix)', () => {
    expect(restoreRecipeId(3042)).toBe(3004)
    expect(restoreRecipeId(323042)).toBe(323004)
    expect(restoreRecipeId(3040)).toBe(3003)
    expect(restoreRecipeId(3031)).toBe(3031)
    expect(normalizeItemForMap(3042, 12)).toBe(3004)
  })

  it('Howling Abyss (12): ARAM-only variants', () => {
    expect(normalizeItemForMap(6697, 12)).toBe(126697) // 狂妄
    expect(normalizeItemForMap(126697, 12)).toBe(126697)
    expect(normalizeItemForMap(4011, 12)).toBe(124011) // 花晓之剑
    expect(normalizeItemForMap(3031, 12)).toBe(3031)
    expect(normalizeItemForMap(223031, 12)).toBe(3031) // 竞技场无尽 → 普通
    expect(normalizeItemForMap(773031, 12)).toBe(3031) // 经典峡谷老装备 → 普通
  })

  it('Summoner’s Rift (11): URF / one-for-all use rift ids', () => {
    expect(normalizeItemForMap(126697, 11)).toBe(6697)
    expect(normalizeItemForMap(3039, 11)).toBe(663039) // 阿塔玛
    expect(normalizeItemForMap(4011, 11)).toBe(664011)
    expect(normalizeItemForMap(223157, 11)).toBe(3157)
    expect(normalizeItemForMap(3157, 11)).toBe(3157)
  })

  it('prefixed ids missing from the table fall back to the base id', () => {
    expect(normalizeItemForMap(229999, 12)).toBe(9999)
    expect(itemFamily(323003)).toBe(3003)
  })

  it('other maps: only strip Arena / classic prefixes', () => {
    expect(normalizeItemForMap(223031, 21)).toBe(3031)
    expect(normalizeItemForMap(126697, 21)).toBe(126697)
    expect(normalizeItemForMap(3031, null)).toBe(3031)
  })
})
