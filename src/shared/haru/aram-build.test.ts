import { describe, expect, it } from 'vitest'

import {
  augmentPlainText,
  augmentRecGroups,
  buildItemGroups,
  fromOpggBuild,
  fromTencentBuild,
  pickAugmentsByTier,
  resolveBuildSource,
  tierOfRank,
  winRateClass
} from './aram-build'

const tencent = {
  shoes: [
    { id: 3006, pickRate: 0.71, winRate: 0.541 },
    { id: 3047, pickRate: 0.12, winRate: 0.552 },
    { id: 3111, pickRate: 0.09, winRate: 0.529 },
    { id: 3009, pickRate: 0.01, winRate: 0.5 }
  ],
  cores: [
    { ids: [6672, 3006, 3031, 3094], pickRate: 0.3, winRate: 0.56 },
    { ids: [3031, 3046, 3036], pickRate: 0.11, winRate: 0.571 }
  ],
  items: [
    { id: 6672, pickRate: 0.38, winRate: 0.556 },
    { id: 3031, pickRate: 0.52, winRate: 0.561 },
    { id: 3036, pickRate: 0.31, winRate: 0.583 },
    { id: 3026, pickRate: 0.22, winRate: 0.577 },
    { id: 3006, pickRate: 0.7, winRate: 0.54 }
  ],
  full: [{ ids: [3006, 6672, 3031, 3094, 3036, 3026], pickRate: 0.04, winRate: 0.602 }]
}

describe('aram-build', () => {
  it('normalizes tencent build: boots out of core, late sorted by win rate, combos folded', () => {
    const v = fromTencentBuild(tencent)!
    expect(v.source).toBe('tencent')
    expect(v.shoes?.id).toBe(3006)
    expect(v.shoesAlt.map((s) => s.id)).toEqual([3047, 3111])
    expect(v.core.map((c) => c.id)).toEqual([6672, 3031, 3094])
    expect(v.core[0].winRate).toBe(0.556)
    expect(v.core[2].winRate).toBeNull() // 没有单件数据
    expect(v.coreStats).toEqual({ winRate: 0.56, pickRate: 0.3 })
    expect(v.late.map((i) => i.id)).toEqual([3036, 3026])
    expect(v.combos.map((c) => c.tag)).toEqual(['核心', '完整六神'])
  })

  it('returns null for empty sources', () => {
    expect(fromTencentBuild(null)).toBeNull()
    expect(fromTencentBuild({ shoes: [], cores: [], items: [], full: [] })).toBeNull()
    expect(
      fromOpggBuild({ starter_items: [], boots: [], core_items: [], last_items: [] })
    ).toBeNull()
  })

  it('normalizes OP.GG build with combo stats', () => {
    const v = fromOpggBuild({
      starter_items: [{ ids: [1055, 2003], win: 51, play: 100, pick_rate: 0.33 }],
      boots: [
        { ids: [3006], win: 535, play: 1000, pick_rate: 0.68 },
        { ids: [3047], win: 50, play: 100, pick_rate: 0.1 }
      ],
      core_items: [
        { ids: [6672, 3031, 3087], win: 549, play: 1000, pick_rate: 0.4 },
        { ids: [3031, 6672, 3094], win: 50, play: 100, pick_rate: 0.2 }
      ],
      last_items: [
        { ids: [3036], win: 60, play: 100, pick_rate: 0.3 },
        { ids: [3031], win: 70, play: 100, pick_rate: 0.3 },
        { ids: [3026], win: 65, play: 100, pick_rate: 0.2 }
      ]
    })!
    expect(v.source).toBe('opgg')
    expect(v.starter.map((s) => s.id)).toEqual([1055, 2003])
    expect(v.shoes).toEqual({ id: 3006, winRate: 0.535, pickRate: 0.68 })
    expect(v.core.map((c) => c.id)).toEqual([6672, 3031, 3087])
    expect(v.coreStats?.winRate).toBeCloseTo(0.549)
    expect(v.late.map((i) => i.id)).toEqual([3026, 3036]) // 3031 已在核心里
    expect(v.combos).toHaveLength(1)
  })

  it('resolves one source at a time with fallback', () => {
    expect(resolveBuildSource('tencent', { tencent: true, opgg: true })).toMatchObject({
      source: 'tencent',
      fallback: false
    })
    const r = resolveBuildSource('tencent', { tencent: false, opgg: true })
    expect(r).toMatchObject({ source: 'opgg', fallback: true })
    expect(r.unavailable.tencent).toBe('暂无')
    expect(
      resolveBuildSource('opgg', { tencent: true, opgg: false }, { opgg: true }).source
    ).toBeNull()
    expect(resolveBuildSource('opgg', { tencent: false, opgg: false }).source).toBeNull()
  })

  it('builds item-set groups', () => {
    const groups = buildItemGroups(fromTencentBuild(tencent)!)
    expect(groups.map((g) => g.title.split(' ')[0])).toEqual([
      '鞋（可换）',
      '核心三件',
      '后期可选（按胜率）',
      '核心',
      '完整六神'
    ])
    expect(groups[0].items).toEqual([3006, 3047, 3111])
  })

  it('tiers, colors, rarity filtering and tooltip text', () => {
    expect(tierOfRank(1, 171)).toBe(1)
    expect(tierOfRank(171, 171)).toBe(5)
    expect(tierOfRank(0, 171)).toBe(0)
    expect(winRateClass(0.55)).toBe('good')
    expect(winRateClass(0.47)).toBe('bad')
    expect(winRateClass(null)).toBe('')
    const rar: Record<number, string> = {
      1: 'kGold',
      2: 'kPrismatic',
      3: 'kPrismatic',
      4: 'kSilver'
    }
    const g = augmentRecGroups(
      [
        { id: 2, tier: 1, pickRate: 0.3 },
        { id: 1, tier: 0, pickRate: 0.1 },
        { id: 3, tier: 0, pickRate: 0.05 },
        { id: 5, tier: 0, pickRate: 0.2, rarity: 'kPrismatic' },
        { id: 4, tier: 2 }
      ],
      (id) => rar[id]
    )
    expect(g.map((x) => x.label)).toEqual(['棱彩', '黄金', '白银'])
    // S→C，同级按选取率；接口给的品质优先
    expect(g[0].rows.map((a) => a.id)).toEqual([5, 3, 2])
    expect(g[0].rows[2].tierLetter).toBe('A')
    expect(augmentPlainText('普攻<br/>造成 <font color="#fff">40% 攻击力</font>&nbsp;伤害')).toBe(
      '普攻\n造成 40% 攻击力 伤害'
    )
  })
})

describe('pickAugmentsByTier (1.6.45 overlay = same order as 海克斯推荐)', () => {
  it('top N per non-empty rarity with a short reason', () => {
    const groups = augmentRecGroups([
      { id: 1, tier: 1, pickRate: 0.0321, rarity: 'kGold' },
      { id: 2, tier: 0, pickRate: 0, rarity: 'kGold' },
      { id: 3, tier: 0, pickRate: 0.1, rarity: 'kPrismatic' },
      { id: 4, tier: 2, rarity: 'kGold' }
    ])
    const g = pickAugmentsByTier(groups, { nameOf: (id) => `A${id}`, perRarity: 2 })
    expect(g.map((x) => x.label)).toEqual(['棱彩', '黄金'])
    expect(g[1].items.map((i) => i.id)).toEqual([2, 1])
    expect(g[1].items[0].reason).toBe('S 级 · 同品质第 1')
    expect(g[1].items[1].reason).toBe('A 级 · 同品质第 2 · 选取率 3.2%')
    expect(g[0].items[0].icon).toBeNull()
  })
})
