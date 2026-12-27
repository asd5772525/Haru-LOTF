import { describe, expect, it } from 'vitest'

import { parseTencentAramBuild } from '../tencent/hextech-rank'
import fx from './__fixtures__/build-variants-21.json'
import { buildItemGroups, buildVariantViews } from './aram-build'
import { buildVariants, classifyBuild, itemClassOf } from './item-variants'

// 真实数据：厄运小姐（21），掌盟 2026-12-16、OP.GG aram 16.24；装备 tags 来自 Data Dragon 16.24.1
const TAGS = fx.tags as Record<string, string[]>
const tagsOf = (id: number) => TAGS[String(id)] ?? null
const isBoots = (id: number) => !!tagsOf(id)?.includes('Boots')
const PRICE = (fx as any).price as Record<string, number>
const isFinished = (id: number) => (PRICE[String(id)] ?? 0) >= 2000

describe('itemClassOf', () => {
  it('classifies by tags', () => {
    expect(itemClassOf(['SpellDamage', 'MagicPenetration'])).toBe('ap')
    expect(itemClassOf(['CriticalStrike', 'Damage'])).toBe('crit')
    expect(itemClassOf(['Damage', 'AttackSpeed', 'SpellDamage', 'OnHit'])).toBe('onhit') // 鬼索
    expect(itemClassOf(['Damage', 'Active', 'NonbootsMovement', 'ArmorPenetration'])).toBe(
      'lethality'
    ) // 幽梦
    expect(itemClassOf(['Health', 'Damage', 'AbilityHaste'])).toBe('bruiser')
    expect(itemClassOf(['Health', 'Armor'])).toBe('tank')
    expect(itemClassOf(['Damage', 'LifeSteal'])).toBe('ad')
    expect(itemClassOf(['Boots', 'AttackSpeed'])).toBeNull()
    expect(itemClassOf(['Consumable'])).toBeNull()
    expect(itemClassOf([])).toBeNull()
  })

  it('classifies whole builds', () => {
    expect(classifyBuild([2503, 6653, 4645], tagsOf)).toMatchObject({
      kind: 'ap',
      antiTank: true,
      strength: 3
    })
    expect(classifyBuild([6676, 3031, 3036], tagsOf)).toMatchObject({
      kind: 'crit',
      antiTank: true
    })
    expect(classifyBuild([6676, 3031, 3072], tagsOf)).toMatchObject({
      kind: 'crit',
      antiTank: false
    })
    expect(classifyBuild([6676, 6696, 6694], tagsOf)?.kind).toBe('lethality')
    expect(classifyBuild([2503, 6653, 6676], tagsOf)?.kind).toBe('ap')
    expect(classifyBuild([], tagsOf)).toBeNull()
  })
})

describe('buildVariants · 厄运小姐 掌盟', () => {
  const b = parseTencentAramBuild(fx.tencentPayload as any)
  const views = buildVariantViews('tencent', b, { tagsOf, isBoots, isFinished, max: 5 })

  it('splits AP and AD builds, AP first (more popular)', () => {
    const labels = views.map((v) => v.variant?.label)
    expect(labels[0]).toBe('AP 法强')
    expect(labels).toContain('AD 暴击')
    // 近似的核心（共用 2 件）合并，不会出现一堆 AP
    expect(labels.filter((l) => l === 'AP 法强')).toHaveLength(1)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('gives each variant matching shoes / late items and fills combos', () => {
    const ap = views.find((v) => v.variant?.kind === 'ap')!
    const ad = views.find((v) => v.variant?.kind === 'crit')!
    expect(ap.core.map((i) => i.id)).toEqual([2503, 6653, 4645])
    // AP 套的后期可选里没有暴击装；AD 套里没有法强装
    expect(ap.late.every((i) => tagsOf(i.id) && !tagsOf(i.id)!.includes('CriticalStrike'))).toBe(
      true
    )
    expect(
      ad.late.every(
        (i) => !tagsOf(i.id)?.includes('SpellDamage') || tagsOf(i.id)!.includes('OnHit')
      )
    ).toBe(true)
    // AP 套鞋优先六神里出现的法师之靴
    expect(ap.shoes?.id).toBe(3020)
    // 掌盟鞋子列表里没有狂战士胫甲，但 AD 六神里有 → 补进来并排第一
    expect(ad.shoes?.id).toBe(3006)
    expect(ap.combos.some((c) => c.tag === '完整六神')).toBe(true)
    expect(ap.combos.some((c) => c.tag === '同流派核心')).toBe(true)
    expect(buildItemGroups(ap).length).toBeGreaterThanOrEqual(3)
  })

  it('respects max', () => {
    expect(buildVariantViews('tencent', b, { tagsOf, isBoots, max: 1 })).toHaveLength(1)
  })
})

describe('buildVariants · 厄运小姐 OP.GG', () => {
  const views = buildVariantViews('opgg', fx.opgg as any, { tagsOf, isBoots, isFinished, max: 3 })
  it('AD crit first, lethality and AP as other variants', () => {
    const labels = views.map((v) => v.variant?.label)
    // 收集者 + 公理圆弧 + 魔切 这种三件各一类的核心并进共用两件的那套，不会出现「AD 暴击 2」
    expect(labels).toEqual(['AD 暴击', 'AD 穿甲', 'AP 法强'])
    // 后期可选不放小件（暴风大剑 / 锯齿短匕）
    expect(views.flatMap((v) => v.late.map((i) => i.id))).not.toContain(1038)
    expect(views.length).toBeLessThanOrEqual(3)
    // 出门装按流派选：AP 套不拿 AD 的出门
    const ap = views.find((v) => v.variant?.kind === 'ap')!
    expect(ap.starter.map((i) => i.id)).not.toContain(1038)
  })
})

describe('buildVariants · edge cases', () => {
  const tags: Record<number, string[]> = {
    1: ['SpellDamage'],
    2: ['SpellDamage'],
    3: ['SpellDamage'],
    4: ['SpellDamage', 'MagicPenetration'],
    10: ['Health', 'Armor'],
    11: ['Health', 'SpellBlock'],
    12: ['Health', 'Armor', 'Aura'],
    20: ['Boots', 'MagicPenetration']
  }
  const t = (id: number) => tags[id] ?? null

  it('drops tiny variants and labels duplicates', () => {
    const v = buildVariants(
      {
        cores: [
          { ids: [1, 2, 3], winRate: 0.5, pickRate: 0.3 },
          { ids: [10, 11, 12], winRate: 0.52, pickRate: 0.005 },
          { ids: [4, 2, 3], winRate: 0.51, pickRate: 0.1 }
        ],
        singles: [],
        shoes: [{ id: 20, winRate: 0.5, pickRate: 0.5 }]
      },
      { tagsOf: t }
    )
    // [4,2,3] 和 [1,2,3] 共用两件 → 合并；坦克出场太低 → 去掉
    expect(v.map((x) => x.label)).toEqual(['AP 法强'])
    expect(v[0].altCores).toHaveLength(1)
    expect(v[0].popularity).toBeCloseTo(0.4)
  })

  it('second variant of same kind gets 对坦 / number suffix', () => {
    const v = buildVariants(
      {
        cores: [
          { ids: [1, 2, 3], winRate: 0.5, pickRate: 0.3 },
          { ids: [4135, 4, 1], winRate: 0.5, pickRate: 0.2 }
        ],
        singles: [],
        shoes: []
      },
      { tagsOf: (id) => (id === 4135 ? ['SpellDamage', 'MagicPenetration'] : t(id)) }
    )
    expect(v.map((x) => x.label)).toEqual(['AP 法强', 'AP 法强 2'])
  })

  it('no cores → no variants (caller falls back to single view)', () => {
    expect(buildVariants({ cores: [], singles: [], shoes: [] }, { tagsOf: t })).toEqual([])
  })
})
