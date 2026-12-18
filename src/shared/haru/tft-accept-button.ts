/**
 * 云顶「接受」按钮的画面识别（纯函数，主进程调用，单测用合成位图）
 *
 * 1.6.37 画面点击兜底用。思路参考 AotoWR2/TFT-Auto-Accept（MIT）：
 *   只在 TFT.log 刚出现确认框后才看画面；只在窗口里「确认框该在的位置」找；
 *   最好的候选必须明显好过第二名（两个差不多的按钮 = 不安全，不点）；
 *   点之前再看一次，位置稳定才点。
 * 区别：参考项目要用户自己框一张按钮截图做模板匹配（OpenCV，阈值 0.90）；
 * 这里没有模板，也不加依赖，改成「颜色块 + 形状 + 位置 + 和排队开始时的画面比是新出现的」打分：
 *   1. 只看窗口中间偏下：x 25%–75%，y 38%–92%
 *   2. 按钮像素 = 饱和度 ≥ 0.30 且亮度 ≥ 0.40（不限色相：金色、青色、蓝色按钮都行）
 *   3. 连通块的外框要像按钮：宽 6%–32% 窗口宽，高 2.5%–13% 窗口高，宽高比 1.6–8
 *   4. 形状：实心（填充 ≥ 55%）或描边（外圈一圈填充 ≥ 55%）
 *   5. 颜色一致（色相集中）、和周围对比明显（外框外一圈不是同样的颜色）
 *   6. 和排队开始时截的画面比，这块区域明显变了（平均亮度差 ≥ 18/255）；没有基准画面时门槛提高
 * 分数 0–1，有基准画面 ≥ 0.72、没有 ≥ 0.85 才算找到；第二名分数差 < 0.06 且离得远 → 不确定，不点。
 */

export interface RawBitmap {
  width: number
  height: number
  /** 每像素 4 字节 */
  data: Uint8Array
  /** Electron NativeImage.toBitmap() 在 Windows 上是 BGRA */
  order: 'bgra' | 'rgba'
}

export interface AcceptButtonCandidate {
  /** 位图坐标（像素） */
  x: number
  y: number
  box: { left: number; top: number; width: number; height: number }
  score: number
  parts: { shape: number; coherence: number; ring: number; size: number; pos: number; diff: number | null }
  kind: 'filled' | 'outline'
}

export interface AcceptButtonResult {
  found: boolean
  /** 没找到 / 不确定的原因（写进诊断） */
  reason: string
  best: AcceptButtonCandidate | null
  second: AcceptButtonCandidate | null
  threshold: number
  candidates: number
}

export const ACCEPT_ROI = { x0: 0.25, x1: 0.75, y0: 0.38, y1: 0.92 }
export const ACCEPT_THRESHOLD_WITH_BASELINE = 0.72
export const ACCEPT_THRESHOLD_NO_BASELINE = 0.85
export const ACCEPT_MIN_DIFF = 18
export const ACCEPT_AMBIGUITY_MARGIN = 0.06
const MIN_SAT = 0.3
const MIN_VAL = 0.4

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/** 区间内 = 1，区间外按比例衰减到 0 */
function band(v: number, lo: number, hi: number, softLo: number, softHi: number) {
  if (v >= lo && v <= hi) return 1
  if (v < lo) return clamp01((v - softLo) / (lo - softLo))
  return clamp01((softHi - v) / (softHi - hi))
}

function rgbAt(b: RawBitmap, x: number, y: number): [number, number, number] {
  const i = (y * b.width + x) * 4
  const d = b.data
  return b.order === 'bgra' ? [d[i + 2], d[i + 1], d[i]] : [d[i], d[i + 1], d[i + 2]]
}

function luma(b: RawBitmap, x: number, y: number) {
  const [r, g, bl] = rgbAt(b, x, y)
  return 0.299 * r + 0.587 * g + 0.114 * bl
}

/** 返回 [h(0–360), s, v]（0–1） */
export function hsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const v = max / 255
  const s = max === 0 ? 0 : (max - min) / max
  let h = 0
  if (max !== min) {
    const d = max - min
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, s, v]
}

/** 整张图几乎全黑（独占全屏时窗口截图常是黑的） */
export function isMostlyBlack(b: RawBitmap, maxMean = 4): boolean {
  const step = Math.max(1, Math.floor(Math.min(b.width, b.height) / 60))
  let sum = 0
  let n = 0
  for (let y = 0; y < b.height; y += step)
    for (let x = 0; x < b.width; x += step) {
      sum += luma(b, x, y)
      n++
    }
  return n === 0 || sum / n < maxMean
}

/**
 * 1.6.41：只截 / 只留「确认框该在的区域」。
 * frame 可以是整个窗口，也可以是窗口里的一块（region 给出它在整窗里的位置和整窗大小）；
 * 识别结果的坐标始终是整窗坐标。
 */
export interface CaptureRegion {
  /** 这块在整窗位图里的左上角 */
  x: number
  y: number
  /** 整窗位图大小（相对尺寸 / 位置都按整窗算） */
  fullWidth: number
  fullHeight: number
}

/** 识别实际会读到的整窗区域（ACCEPT_ROI 按采样步长对齐后）；截图只需要这一块 */
export function acceptRoiRect(fullWidth: number, fullHeight: number) {
  const step = Math.max(1, Math.round(fullWidth / 640))
  const gx0 = Math.floor((fullWidth * ACCEPT_ROI.x0) / step)
  const gx1 = Math.floor((fullWidth * ACCEPT_ROI.x1) / step)
  const gy0 = Math.floor((fullHeight * ACCEPT_ROI.y0) / step)
  const gy1 = Math.floor((fullHeight * ACCEPT_ROI.y1) / step)
  return {
    x: gx0 * step,
    y: gy0 * step,
    width: Math.max(0, gx1 - gx0) * step,
    height: Math.max(0, gy1 - gy0) * step
  }
}

/** 从整窗位图裁出识别区域（复制像素，原图可以立即丢掉） */
export function cropBitmap(
  b: RawBitmap,
  r: { x: number; y: number; width: number; height: number }
): RawBitmap {
  const x0 = Math.max(0, Math.min(b.width, Math.floor(r.x)))
  const y0 = Math.max(0, Math.min(b.height, Math.floor(r.y)))
  const w = Math.max(0, Math.min(b.width - x0, Math.floor(r.width)))
  const h = Math.max(0, Math.min(b.height - y0, Math.floor(r.height)))
  const out = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const src = ((y + y0) * b.width + x0) * 4
    out.set(b.data.subarray(src, src + w * 4), y * w * 4)
  }
  return { width: w, height: h, data: out, order: b.order }
}

export function detectAcceptButton(
  frameIn: RawBitmap,
  opts: { baseline?: RawBitmap | null; region?: CaptureRegion | null } = {}
): AcceptButtonResult {
  const region = opts.region ?? null
  const rx = region?.x ?? 0
  const ry = region?.y ?? 0
  const W = region?.fullWidth ?? frameIn.width
  const H = region?.fullHeight ?? frameIn.height
  // 整窗坐标 → 这块位图里的坐标（下面先检查这块覆盖了整个识别区域，采样不会越界）
  const frame: RawBitmap = frameIn
  const fw = frameIn.width
  const fh = frameIn.height
  const baseline =
    opts.baseline && opts.baseline.width === fw && opts.baseline.height === fh ? opts.baseline : null
  const px = (x: number) => x - rx
  const py = (y: number) => y - ry
  const threshold = baseline ? ACCEPT_THRESHOLD_WITH_BASELINE : ACCEPT_THRESHOLD_NO_BASELINE
  const empty = (reason: string, candidates = 0): AcceptButtonResult => ({
    found: false,
    reason,
    best: null,
    second: null,
    threshold,
    candidates
  })
  if (W < 200 || H < 120 || frame.data.length < fw * fh * 4) return empty('画面太小或数据不全')
  if (region) {
    const need = acceptRoiRect(W, H)
    if (rx > need.x || ry > need.y || rx + fw < need.x + need.width || ry + fh < need.y + need.height) {
      return empty('截图区域没有覆盖确认框位置')
    }
  }
  if (isMostlyBlack(frame)) return empty('画面是黑的（独占全屏 / 窗口没画出来）')

  // 降采样网格：长边约 640 格
  const step = Math.max(1, Math.round(W / 640))
  const gx0 = Math.floor((W * ACCEPT_ROI.x0) / step)
  const gx1 = Math.floor((W * ACCEPT_ROI.x1) / step)
  const gy0 = Math.floor((H * ACCEPT_ROI.y0) / step)
  const gy1 = Math.floor((H * ACCEPT_ROI.y1) / step)
  const GW = gx1 - gx0
  const GH = gy1 - gy0
  const mask = new Uint8Array(GW * GH)
  const hue = new Float32Array(GW * GH)
  for (let gy = 0; gy < GH; gy++)
    for (let gx = 0; gx < GW; gx++) {
      const [r, g, b] = rgbAt(frame, px((gx + gx0) * step), py((gy + gy0) * step))
      const [h, s, v] = hsv(r, g, b)
      if (s >= MIN_SAT && v >= MIN_VAL) {
        mask[gy * GW + gx] = 1
        hue[gy * GW + gx] = h
      }
    }

  // 连通块（4 邻接）
  const label = new Int32Array(GW * GH).fill(-1)
  const comps: { x0: number; y0: number; x1: number; y1: number; n: number; hc: number; hs: number }[] = []
  const stack: number[] = []
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || label[i] !== -1) continue
    const id = comps.length
    const c = { x0: GW, y0: GH, x1: -1, y1: -1, n: 0, hc: 0, hs: 0 }
    label[i] = id
    stack.push(i)
    while (stack.length) {
      const j = stack.pop()!
      const x = j % GW
      const y = (j - x) / GW
      c.n++
      const rad = (hue[j] * Math.PI) / 180
      c.hc += Math.cos(rad)
      c.hs += Math.sin(rad)
      if (x < c.x0) c.x0 = x
      if (x > c.x1) c.x1 = x
      if (y < c.y0) c.y0 = y
      if (y > c.y1) c.y1 = y
      const nb = [x > 0 ? j - 1 : -1, x < GW - 1 ? j + 1 : -1, y > 0 ? j - GW : -1, y < GH - 1 ? j + GW : -1]
      for (const k of nb) {
        if (k >= 0 && mask[k] && label[k] === -1) {
          label[k] = id
          stack.push(k)
        }
      }
    }
    comps.push(c)
  }

  const cands: AcceptButtonCandidate[] = []
  for (let id = 0; id < comps.length; id++) {
    const c = comps[id]
    const bw = c.x1 - c.x0 + 1
    const bh = c.y1 - c.y0 + 1
    const relW = (bw * step) / W
    const relH = (bh * step) / H
    const aspect = (bw * step) / (bh * step)
    if (relW < 0.04 || relH < 0.015 || relW > 0.4 || relH > 0.18) continue
    if (aspect < 1.3 || aspect > 10) continue
    const size = Math.min(band(relW, 0.06, 0.32, 0.04, 0.4), band(relH, 0.025, 0.13, 0.015, 0.18), band(aspect, 1.6, 8, 1.3, 10))
    // 形状：实心 / 描边
    const fill = c.n / (bw * bh)
    const t = Math.max(1, Math.round(Math.min(bw, bh) * 0.15))
    let perimN = 0
    let perimIn = 0
    let interN = 0
    let interIn = 0
    for (let y = c.y0; y <= c.y1; y++)
      for (let x = c.x0; x <= c.x1; x++) {
        const inC = label[y * GW + x] === id ? 1 : 0
        const edge = x - c.x0 < t || c.x1 - x < t || y - c.y0 < t || c.y1 - y < t
        if (edge) {
          perimN++
          perimIn += inC
        } else {
          interN++
          interIn += inC
        }
      }
    const perimFill = perimN ? perimIn / perimN : 0
    const interFill = interN ? interIn / interN : 0
    const filledScore = clamp01((fill - 0.5) / 0.3)
    const outlineScore = interFill < 0.5 ? clamp01((perimFill - 0.5) / 0.3) * 0.95 : 0
    const shape = Math.max(filledScore, outlineScore)
    const kind: 'filled' | 'outline' = filledScore >= outlineScore ? 'filled' : 'outline'
    // 色相集中度（合成结果长度）
    const R = Math.hypot(c.hc, c.hs) / c.n
    const coherence = clamp01((R - 0.7) / 0.25)
    // 外圈对比：外框外一圈里同类像素少
    const ringT = Math.max(2, Math.round(bh * 0.4))
    let ringN = 0
    let ringIn = 0
    for (let y = c.y0 - ringT; y <= c.y1 + ringT; y++)
      for (let x = c.x0 - ringT; x <= c.x1 + ringT; x++) {
        if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) continue
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue
        ringN++
        if (mask[y * GW + x]) ringIn++
      }
    const ring = ringN ? clamp01(1 - ringIn / ringN / 0.35) : 0
    // 位置：越靠水平中线越好
    const cx = ((c.x0 + c.x1 + 1) / 2 + gx0) * step
    const cy = ((c.y0 + c.y1 + 1) / 2 + gy0) * step
    const pos = Math.max(0.3, 1 - Math.abs(cx / W - 0.5) / 0.25)
    // 和基准画面比
    let diff: number | null = null
    if (baseline) {
      let sum = 0
      let n = 0
      for (let y = c.y0; y <= c.y1; y++)
        for (let x = c.x0; x <= c.x1; x++) {
          const fx = px((x + gx0) * step)
          const fy = py((y + gy0) * step)
          sum += Math.abs(luma(frame, fx, fy) - luma(baseline, fx, fy))
          n++
        }
      diff = n ? sum / n : 0
    }
    let score = shape * 0.35 + coherence * 0.15 + ring * 0.2 + size * 0.15 + pos * 0.15
    if (shape < 0.5 || ring < 0.4) score = Math.min(score, 0.5)
    if (diff !== null && diff < ACCEPT_MIN_DIFF) score = Math.min(score, 0.4)
    cands.push({
      x: Math.round(cx),
      y: Math.round(cy),
      box: { left: (c.x0 + gx0) * step, top: (c.y0 + gy0) * step, width: bw * step, height: bh * step },
      score: Math.round(score * 1000) / 1000,
      parts: {
        shape: Math.round(shape * 100) / 100,
        coherence: Math.round(coherence * 100) / 100,
        ring: Math.round(ring * 100) / 100,
        size: Math.round(size * 100) / 100,
        pos: Math.round(pos * 100) / 100,
        diff: diff === null ? null : Math.round(diff)
      },
      kind
    })
  }
  cands.sort((a, b) => b.score - a.score)
  const best = cands[0] ?? null
  const second = cands[1] ?? null
  const res: AcceptButtonResult = { found: false, reason: '', best, second, threshold, candidates: cands.length }
  if (!best) {
    res.reason = '中间偏下没有像按钮的色块'
    return res
  }
  if (best.score < threshold) {
    res.reason =
      best.parts.diff !== null && best.parts.diff < ACCEPT_MIN_DIFF
        ? `最像的色块和排队开始时一样（没变化，差 ${best.parts.diff}），不是新弹出的确认框`
        : `最像的色块分数 ${best.score} < ${threshold}`
    return res
  }
  if (second && second.score > best.score - ACCEPT_AMBIGUITY_MARGIN) {
    const far = Math.hypot(second.x - best.x, second.y - best.y) > Math.max(20, best.box.width * 0.6)
    if (far) {
      res.reason = `有两个差不多的按钮（${best.score} / ${second.score}），不确定点哪个`
      return res
    }
  }
  res.found = true
  res.reason = 'ok'
  return res
}
