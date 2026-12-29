import { describe, expect, it } from 'vitest'

import {
  COL_W,
  LAYOUT,
  REGION_COMPS,
  REGION_KEYS,
  REGION_THEMES,
  colX,
  obtainedRegion,
  pickRegion,
  regionComp,
  regionToSave
} from './hub-regions'

describe('1.6.82 城邦 = 拿到的英雄的出身', () => {
  it('英雄 → 城邦映射，不认识的英雄归符文之地', () => {
    expect(obtainedRegion(11)).toBe('ionia') // 剑圣
    expect(obtainedRegion(122)).toBe('noxus') // 德莱厄斯
    expect(obtainedRegion(86)).toBe('demacia') // 盖伦
    expect(obtainedRegion(99999)).toBe('runeterra')
    expect(obtainedRegion(0)).toBeNull()
    expect(obtainedRegion(null)).toBeNull()
  })

  it('第一次打开（没存过）= 符文之地', () => {
    expect(pickRegion({})).toBe('runeterra')
    expect(pickRegion({ last: null })).toBe('runeterra')
    expect(pickRegion({ last: 'garbage' })).toBe('runeterra')
  })

  it('拿到英雄就换，没英雄（大厅 / 云顶）保持存下来的', () => {
    expect(pickRegion({ championId: 11, last: 'noxus' })).toBe('ionia')
    expect(pickRegion({ championId: 0, last: 'ionia' })).toBe('ionia')
    expect(pickRegion({ manual: 'void', championId: 11, last: 'noxus' })).toBe('void')
    expect(pickRegion({ manual: 'auto', championId: 0, last: 'zaun' })).toBe('zaun')
  })

  it('存储规则：拿到新英雄才改，跨会话保持', () => {
    let saved: string | null = null
    // 第一次打开，没英雄
    saved = regionToSave(0, saved)
    expect(saved).toBeNull()
    expect(pickRegion({ last: saved })).toBe('runeterra')
    // 大乱斗分到易
    saved = regionToSave(11, saved)
    expect(saved).toBe('ionia')
    // 下一局云顶（没有英雄）→ 保持
    saved = regionToSave(0, saved)
    expect(saved).toBe('ionia')
    // 重开 Haru（同一份存储）
    expect(pickRegion({ championId: 0, last: saved })).toBe('ionia')
    // 拿到德莱厄斯
    saved = regionToSave(122, saved)
    expect(saved).toBe('noxus')
    // 拿到不认识的英雄 → 符文之地
    expect(regionToSave(99999, saved)).toBe('runeterra')
  })

  it('每个英雄只属于一个城邦', () => {
    const seen = new Map<number, string>()
    for (const k of REGION_KEYS)
      for (const id of REGION_THEMES[k].champions) {
        expect(seen.get(id), `英雄 ${id}`).toBeUndefined()
        seen.set(id, k)
      }
  })
})

describe('1.6.84 城邦构图（两栏对称）', () => {
  it('14 个城邦都有构图，核心 200–240，两栏不压核心、不出舞台，底部落在核心水平线附近', () => {
    for (const k of REGION_KEYS) {
      const c = REGION_COMPS[k]
      expect(c, k).toBeTruthy()
      expect(c.core.size).toBeGreaterThanOrEqual(200)
      expect(c.core.size).toBeLessThanOrEqual(240)
      expect(c.core.y + c.core.size + 26).toBeLessThanOrEqual(760)
      const L = colX('left')
      const R = colX('right')
      expect(L + COL_W, k).toBeLessThanOrEqual(c.core.x)
      expect(R, k).toBeGreaterThanOrEqual(c.core.x + c.core.size)
      expect(R + COL_W).toBeLessThanOrEqual(1280)
      const sk = LAYOUT.skins
      expect(sk.w * 3 + sk.gap * 2).toBeLessThanOrEqual(COL_W)
      const mid = c.core.y + c.core.size / 2
      expect(Math.abs(LAYOUT.friends.y + 50 - mid), k).toBeLessThan(60)
      expect(LAYOUT.log.y).toBe(LAYOUT.friends.y)
      expect(c.verb.length).toBeGreaterThan(0)
    }
  })

  it('各城邦战绩不全在同一侧', () => {
    const sides = new Set(REGION_KEYS.map((k) => REGION_COMPS[k].side))
    expect(sides.size).toBe(2)
  })

  it('不认识的城邦用符文之地的构图', () => {
    expect(regionComp('nope')).toBe(REGION_COMPS.runeterra)
  })
})
