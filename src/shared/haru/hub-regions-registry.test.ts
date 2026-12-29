import { describe, expect, it } from 'vitest'

import {
  MODULES,
  REGION_KEYS,
  REGION_THEMES,
  championRegion,
  cornerAsset,
  pickRegion
} from './hub-regions'

/** 1.6.79：没有城邦的 21 位英雄（宇宙站阵营「符文之地」） */
const RUNETERRA = {
  安妮: 1,
  费德提克: 9,
  阿利斯塔: 12,
  瑞兹: 13,
  贾克斯: 24,
  基兰: 26,
  伊芙琳: 28,
  萨科: 35,
  魔腾: 56,
  布兰德: 63,
  菲兹: 105,
  奥瑞利安索尔: 136,
  千珏: 203,
  塔姆: 223,
  赛娜: 235,
  卢锡安: 236,
  亚托克斯: 266,
  娜美: 267,
  巴德: 432,
  斯莫德: 901,
  'id-904': 904
}

describe('1.6.80 城邦注册表（数据驱动）', () => {
  it('每个主题一个文件：key 唯一、顺序固定、都有出身英雄', () => {
    expect(new Set(REGION_KEYS).size).toBe(REGION_KEYS.length)
    expect(REGION_KEYS[0]).toBe('noxus')
    expect(REGION_KEYS[REGION_KEYS.length - 1]).toBe('runeterra')
    for (const k of REGION_KEYS) {
      expect(REGION_THEMES[k].key).toBe(k)
      expect(REGION_THEMES[k].champions.length).toBeGreaterThan(0)
      expect(MODULES[REGION_THEMES[k].module]).toBeTypeOf('function')
    }
  })

  it('同一个英雄只属于一个城邦', () => {
    const seen = new Map<number, string>()
    for (const k of REGION_KEYS)
      for (const id of REGION_THEMES[k].champions) {
        expect(seen.get(id), `英雄 ${id} 同时在 ${seen.get(id)} 和 ${k}`).toBeUndefined()
        seen.set(id, k)
      }
    for (const [id, k] of seen) expect(championRegion(id)).toBe(k)
  })

  it('符文之地 21 位无归属英雄', () => {
    expect(REGION_THEMES.runeterra.champions).toHaveLength(21)
    for (const id of Object.values(RUNETERRA)) expect(championRegion(id)).toBe('runeterra')
    expect([...REGION_THEMES.runeterra.champions].sort((a, b) => a - b)).toEqual(
      Object.values(RUNETERRA).sort((a, b) => a - b)
    )
  })

  it('常见英雄出身', () => {
    expect(championRegion(157)).toBe('ionia') // 亚索
    expect(championRegion(86)).toBe('demacia') // 盖伦
    expect(championRegion(122)).toBe('noxus') // 德莱厄斯
    expect(championRegion(222)).toBe('zaun') // 金克丝
    expect(championRegion(0)).toBeNull()
    expect(championRegion(null)).toBeNull()
    expect(championRegion(undefined)).toBeNull()
  })

  it('无归属英雄选到时不再沿用上一个城邦', () => {
    expect(pickRegion({ championId: 266, last: 'noxus', now: 0 })).toBe('runeterra')
    expect(pickRegion({ championId: 0, last: 'noxus', now: 0 })).toBe('noxus')
    expect(pickRegion({ championId: 0, last: 'not-a-region', now: 0 })).toBe(pickRegion({ now: 0 }))
  })

  it('角饰按主题里的 corner 选', () => {
    for (const k of REGION_KEYS) {
      const c = REGION_THEMES[k].corner
      expect(cornerAsset(k)).toBe(c === 'city' ? k : c)
    }
  })
})
