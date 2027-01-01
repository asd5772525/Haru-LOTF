import { describe, expect, it } from 'vitest'

import { toLayerSet } from './index'

const P = '../../../assets/hub/layer'
describe('1.6.82 城邦分层素材', () => {
  it('缺文件时用符文之地的同名图，不报错', () => {
    const base = {
      [`${P}/runeterra/region-runeterra-bg.webp`]: 'r-bg',
      [`${P}/runeterra/landmark-runeterra.webp`]: 'r-lm',
      [`${P}/runeterra/fg-runeterra.webp`]: 'r-fg',
      [`${P}/runeterra/core/core-base.webp`]: 'r-base',
      [`${P}/runeterra/core/core-emblem.webp`]: 'r-em',
      [`${P}/runeterra/obj/top5.webp`]: 'r-h1'
    }
    const own = {
      [`${P}/ionia/region-ionia-bg.webp`]: 'i-bg',
      [`${P}/ionia/obj/record.webp`]: 'i-log'
    }
    const s = toLayerSet('ionia', own, base)
    expect(s.bg).toBe('i-bg')
    expect(s.landmark).toBe('r-lm')
    expect(s.core.base).toBe('r-base')
    expect(s.core.ring).toBe('')
    expect(s.core.ready).toBe('r-em')
    expect(s.core.ringLit).toBe('')
    expect(s.core.plinth).toBe('')
    expect(s.obj.record).toBe('i-log')
    expect(s.obj.top5).toBe('r-h1')
  })

  it('1.6.97 核心 v2：点亮环和托台按城邦取', () => {
    const own = {
      [`${P}/void/core/core-ring-lit.webp`]: 'v-lit',
      [`${P}/void/core/core-plinth.webp`]: 'v-pl',
      [`${P}/void/core/core-ready.webp`]: 'v-ready'
    }
    const s = toLayerSet('void', own, {})
    expect(s.core.ringLit).toBe('v-lit')
    expect(s.core.plinth).toBe('v-pl')
    expect(s.core.ready).toBe('v-ready')
  })

  it('什么都没有也能出一组空素材', () => {
    const s = toLayerSet('void', {}, {})
    expect(s.bg).toBe('')
    expect(s.obj).toEqual({})
  })
})
