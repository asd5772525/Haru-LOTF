import { describe, expect, it } from 'vitest'

import {
  type RawBitmap,
  acceptRoiRect,
  cropBitmap,
  detectAcceptButton,
  hsv,
  isMostlyBlack
} from './tft-accept-button'

type RGB = [number, number, number]

function canvas(w: number, h: number, bg: RGB, order: 'bgra' | 'rgba' = 'bgra'): RawBitmap {
  const data = new Uint8Array(w * h * 4)
  const b: RawBitmap = { width: w, height: h, data, order }
  rect(b, 0, 0, w, h, bg)
  return b
}

function rect(b: RawBitmap, x: number, y: number, w: number, h: number, c: RGB) {
  for (let yy = Math.max(0, y); yy < Math.min(b.height, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(b.width, x + w); xx++) {
      const i = (yy * b.width + xx) * 4
      if (b.order === 'bgra') {
        b.data[i] = c[2]
        b.data[i + 1] = c[1]
        b.data[i + 2] = c[0]
      } else {
        b.data[i] = c[0]
        b.data[i + 1] = c[1]
        b.data[i + 2] = c[2]
      }
      b.data[i + 3] = 255
    }
}

/** 模拟大厅：深色背景 + 一些灰色面板 */
function lobby(w = 1920, h = 1080, order: 'bgra' | 'rgba' = 'bgra') {
  const b = canvas(w, h, [18, 24, 32], order)
  rect(b, 0, 0, w, Math.round(h * 0.07), [40, 44, 50])
  rect(b, Math.round(w * 0.05), Math.round(h * 0.15), Math.round(w * 0.2), Math.round(h * 0.6), [55, 58, 62])
  return b
}

/** 在画面上画一个确认框：暗色弹窗 + 实心金色「接受」按钮（带白字）+ 灰色「拒绝」 */
function withPopup(b: RawBitmap, style: 'filled' | 'outline' = 'filled', color: RGB = [200, 160, 60]) {
  const W = b.width
  const H = b.height
  rect(b, Math.round(W * 0.33), Math.round(H * 0.3), Math.round(W * 0.34), Math.round(H * 0.45), [12, 16, 22])
  const bx = Math.round(W * 0.42)
  const by = Math.round(H * 0.6)
  const bw = Math.round(W * 0.16)
  const bh = Math.round(H * 0.06)
  if (style === 'filled') {
    rect(b, bx, by, bw, bh, color)
    // 白字
    for (let k = 0; k < 4; k++) rect(b, bx + Math.round(bw * (0.3 + k * 0.1)), by + Math.round(bh * 0.3), Math.round(bw * 0.05), Math.round(bh * 0.4), [245, 245, 245])
  } else {
    const t = Math.max(3, Math.round(bh * 0.12))
    rect(b, bx, by, bw, t, color)
    rect(b, bx, by + bh - t, bw, t, color)
    rect(b, bx, by, t, bh, color)
    rect(b, bx + bw - t, by, t, bh, color)
    rect(b, bx + t, by + t, bw - 2 * t, bh - 2 * t, [20, 40, 50])
  }
  // 拒绝：灰色（不饱和）
  rect(b, Math.round(W * 0.45), Math.round(H * 0.69), Math.round(W * 0.1), Math.round(H * 0.035), [90, 90, 92])
  return { cx: bx + bw / 2, cy: by + bh / 2 }
}

describe('detectAcceptButton', () => {
  it('hsv 基本换算', () => {
    expect(hsv(255, 0, 0)).toEqual([0, 1, 1])
    expect(hsv(0, 0, 0)).toEqual([0, 0, 0])
    expect(Math.round(hsv(0, 255, 255)[0])).toBe(180)
  })

  it('1920×1080：找到实心金色按钮，中心在按钮内', () => {
    const base = lobby()
    const f = lobby()
    const { cx, cy } = withPopup(f)
    const r = detectAcceptButton(f, { baseline: base })
    expect(r.found).toBe(true)
    expect(Math.abs(r.best!.x - cx)).toBeLessThan(20)
    expect(Math.abs(r.best!.y - cy)).toBeLessThan(15)
    expect(r.best!.score).toBeGreaterThanOrEqual(r.threshold)
  })

  it('没有基准画面也能找到（门槛更高）', () => {
    const f = lobby()
    withPopup(f)
    const r = detectAcceptButton(f)
    expect(r.threshold).toBe(0.85)
    expect(r.found).toBe(true)
  })

  it('描边青色按钮也认', () => {
    const base = lobby()
    const f = lobby()
    withPopup(f, 'outline', [40, 200, 210])
    const r = detectAcceptButton(f, { baseline: base })
    expect(r.found).toBe(true)
    expect(r.best!.kind).toBe('outline')
  })

  it('缩放后的窗口（1280×720，RGBA）也认', () => {
    const base = lobby(1280, 720, 'rgba')
    const f = lobby(1280, 720, 'rgba')
    const { cx } = withPopup(f, 'filled', [60, 140, 220])
    const r = detectAcceptButton(f, { baseline: base })
    expect(r.found).toBe(true)
    expect(Math.abs(r.best!.x - cx)).toBeLessThan(15)
  })

  it('没有确认框的大厅：不认', () => {
    const r = detectAcceptButton(lobby(), { baseline: lobby() })
    expect(r.found).toBe(false)
  })

  it('和排队开始时一样的按钮（大厅里本来就有的）：不认', () => {
    const base = lobby()
    withPopup(base)
    const f = lobby()
    withPopup(f)
    const r = detectAcceptButton(f, { baseline: base })
    expect(r.found).toBe(false)
    expect(r.reason).toMatch(/没变化/)
  })

  it('两个一样的按钮：不确定，不点', () => {
    const base = lobby()
    const f = lobby()
    const W = f.width
    const H = f.height
    rect(f, Math.round(W * 0.3), Math.round(H * 0.6), Math.round(W * 0.14), Math.round(H * 0.06), [200, 160, 60])
    rect(f, Math.round(W * 0.56), Math.round(H * 0.6), Math.round(W * 0.14), Math.round(H * 0.06), [200, 160, 60])
    const r = detectAcceptButton(f, { baseline: base })
    expect(r.found).toBe(false)
    expect(r.reason).toMatch(/两个/)
  })

  it('按钮在画面顶部（不在确认框位置）：不认', () => {
    const base = lobby()
    const f = lobby()
    rect(f, Math.round(f.width * 0.42), Math.round(f.height * 0.1), Math.round(f.width * 0.16), Math.round(f.height * 0.06), [200, 160, 60])
    expect(detectAcceptButton(f, { baseline: base }).found).toBe(false)
  })

  it('大面积色块（游戏画面草地）：不认', () => {
    const base = lobby()
    const f = lobby()
    rect(f, Math.round(f.width * 0.2), Math.round(f.height * 0.35), Math.round(f.width * 0.6), Math.round(f.height * 0.6), [60, 150, 50])
    expect(detectAcceptButton(f, { baseline: base }).found).toBe(false)
  })

  it('黑屏 / 太小：不认并说明原因', () => {
    const black = canvas(1920, 1080, [0, 0, 0])
    expect(isMostlyBlack(black)).toBe(true)
    expect(detectAcceptButton(black).reason).toMatch(/黑/)
    expect(detectAcceptButton(canvas(100, 80, [10, 10, 10])).found).toBe(false)
  })
})

describe('1.6.41 只截识别区域', () => {
  it('acceptRoiRect 落在窗口内且覆盖 ROI', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1280, 720],
      [2560, 1440],
      [1024, 576]
    ]) {
      const r = acceptRoiRect(w, h)
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.width).toBeLessThanOrEqual(w)
      expect(r.y + r.height).toBeLessThanOrEqual(h)
      // 只占窗口的一小半
      expect((r.width * r.height) / (w * h)).toBeLessThan(0.3)
    }
  })

  it('裁剪后的识别结果和整窗完全一致（坐标仍是整窗坐标）', () => {
    for (const [w, h, order] of [
      [1920, 1080, 'bgra'],
      [1280, 720, 'rgba']
    ] as const) {
      const base = lobby(w, h, order)
      const full = lobby(w, h, order)
      withPopup(full)
      const roi = acceptRoiRect(w, h)
      const region = { x: roi.x, y: roi.y, fullWidth: w, fullHeight: h }
      const a = detectAcceptButton(full, { baseline: base })
      const b = detectAcceptButton(cropBitmap(full, roi), {
        baseline: cropBitmap(base, roi),
        region
      })
      expect(b.found).toBe(true)
      expect(b).toEqual(a)
      const c = detectAcceptButton(cropBitmap(full, roi), { region })
      expect(c).toEqual(detectAcceptButton(full))
    }
  })

  it('裁剪区域没覆盖识别区域：不认', () => {
    const full = lobby()
    withPopup(full)
    const roi = acceptRoiRect(1920, 1080)
    const small = { ...roi, width: roi.width - 40 }
    const r = detectAcceptButton(cropBitmap(full, small), {
      region: { x: small.x, y: small.y, fullWidth: 1920, fullHeight: 1080 }
    })
    expect(r.found).toBe(false)
    expect(r.reason).toMatch(/没有覆盖/)
  })

  it('cropBitmap 复制正确的像素', () => {
    const b = canvas(10, 8, [1, 2, 3], 'rgba')
    rect(b, 4, 3, 2, 2, [200, 100, 50])
    const c = cropBitmap(b, { x: 4, y: 3, width: 3, height: 2 })
    expect(c.width).toBe(3)
    expect(c.height).toBe(2)
    expect(Array.from(c.data.slice(0, 4))).toEqual([200, 100, 50, 255])
    expect(Array.from(c.data.slice(8, 12))).toEqual([1, 2, 3, 255])
  })
})
