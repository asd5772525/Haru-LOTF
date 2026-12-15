import { describe, expect, it } from 'vitest'

import { dHash, findHealthBars, hamming, shopCardRects, shopVisible, titleBarOffset, unitCropRect } from './vision'

const W = 1920
const H = 1080

function canvas() {
  const b = new Uint8Array(W * H * 4)
  for (let i = 0; i < b.length; i += 4) {
    b[i] = 40
    b[i + 1] = 60
    b[i + 2] = 50
    b[i + 3] = 255
  }
  return b
}

function bar(b: Uint8Array, x: number, y: number, len: number, rgb: [number, number, number]) {
  for (let yy = y; yy < y + 5; yy++) {
    for (let xx = x; xx < x + len; xx++) {
      // 每 12 像素一道血量刻度
      if ((xx - x) % 12 === 11) continue
      const i = (yy * W + xx) * 4
      b[i] = rgb[2]
      b[i + 1] = rgb[1]
      b[i + 2] = rgb[0]
    }
  }
}

describe('vision', () => {
  it('finds own and enemy health bars, ignores tactician-wide bars', () => {
    const b = canvas()
    bar(b, 500, 300, 62, [20, 210, 30])
    bar(b, 900, 420, 60, [160, 20, 15])
    bar(b, 1200, 200, 76, [20, 210, 30])
    const bars = findHealthBars(b, W, H)
    expect(bars.map((x) => [x.color, x.x, x.y])).toEqual([
      ['g', 500, 300],
      ['r', 900, 420]
    ])
  })

  it('scales with window width', () => {
    const r = unitCropRect({ color: 'g', x: 500, y: 300, width: 62 }, W, H)
    expect(r).toEqual({ x: 475, y: 308, width: 100, height: 110 })
    expect(shopCardRects(960, 540)[0].card.x).toBe(273)
  })

  it('dHash is stable and hamming counts bits', () => {
    const b = canvas()
    bar(b, 500, 300, 62, [20, 210, 30])
    const r = { x: 480, y: 280, width: 100, height: 60 }
    expect(dHash(b, W, r)).toBe(dHash(b, W, r))
    expect(hamming('0f', 'f0')).toBe(8)
    expect(hamming('00', '00')).toBe(0)
  })

  it('title bar offset and hidden shop', () => {
    expect(titleBarOffset(1920, 1111)).toBe(31)
    expect(titleBarOffset(1920, 1080)).toBe(0)
    expect(shopVisible(canvas(), W, H)).toBe(false)
  })
})
