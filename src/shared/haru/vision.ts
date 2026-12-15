/**
 * 云顶读屏识别（第一步：采集与标注）
 *
 * 只做纯计算：在截图里找棋子血条、算裁剪框、算图片指纹。截图、存文件在主进程 tft-vision 里。
 * 坐标都按 1920×1080 的游戏画面写，再按实际宽度缩放。
 */

export const TFT_VISION_NAMESPACE = 'haru-tft-vision-main'

/** 基准宽度 */
export const BASE_WIDTH = 1920
export const BASE_HEIGHT = 1080

export interface HealthBar {
  /** 血条颜色：g = 自己的棋子（绿），r = 别人的棋子（红） */
  color: 'g' | 'r'
  x: number
  y: number
  width: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * 在 BGRA 位图里找棋子血条。
 * 血条是一段被血量刻度切开的横条（1920 宽时约 36–66 像素长、4–5 像素高），上方是深色边框。
 * 召唤师（小小英雄）的血条更宽，会被宽度上限排除。
 */
export function findHealthBars(bgra: Uint8Array, width: number, height: number): HealthBar[] {
  const scale = width / BASE_WIDTH
  const minLen = Math.round(30 * scale)
  const maxLen = Math.round(66 * scale)
  const maxGap = Math.max(2, Math.round(5 * scale))
  // 顶部计时条和底部商店区域不找
  const yStart = Math.round(40 * scale)
  const yEnd = height - Math.round(180 * scale)

  const isColor = (i: number, color: 'g' | 'r') => {
    const b = bgra[i]
    const g = bgra[i + 1]
    const r = bgra[i + 2]
    if (color === 'g') return g > 130 && r < 90 && b < 110 && g - r > 90
    return r > 120 && g < 60 && b < 60 && r - g > 90
  }
  const rowMean = (y: number, x0: number, x1: number, color: 'g' | 'r') => {
    if (y < 0 || y >= height || x1 <= x0) return 0
    let n = 0
    for (let x = x0; x < x1; x++) if (isColor((y * width + x) * 4, color)) n++
    return n / (x1 - x0)
  }

  const found: HealthBar[] = []
  for (const color of ['g', 'r'] as const) {
    for (let y = yStart; y < yEnd; y++) {
      let x = 0
      while (x < width) {
        if (!isColor((y * width + x) * 4, color)) {
          x++
          continue
        }
        const s = x
        let gap = 0
        while (x < width && gap <= maxGap) {
          gap = isColor((y * width + x) * 4, color) ? 0 : gap + 1
          x++
        }
        x -= gap
        const len = x - s
        if (
          len >= minLen &&
          len <= maxLen &&
          rowMean(y + 1, s, x, color) > 0.6 &&
          rowMean(y - 2, s, x, color) < 0.3
        ) {
          found.push({ color, x: s, y, width: len })
        }
      }
    }
  }

  // 同一根血条会在相邻几行被重复找到
  const out: HealthBar[] = []
  const dx = 15 * scale
  const dy = 6 * scale
  for (const b of found) {
    if (!out.some((c) => Math.abs(c.x - b.x) < dx && Math.abs(c.y - b.y) < dy)) out.push(b)
  }
  return out
}

/** 血条下方棋子的裁剪框（棋子模型大致在血条左 25、下 8 到下 118 像素之间） */
export function unitCropRect(bar: HealthBar, width: number, height: number): Rect {
  const s = width / BASE_WIDTH
  const x = Math.round(bar.x - 25 * s)
  const y = Math.round(bar.y + 8 * s)
  return clampRect({ x, y, width: Math.round(100 * s), height: Math.round(110 * s) }, width, height)
}

/** 商店五张卡（整张卡和底部名字条），按 1920×1080 写 */
const SHOP_CARD_X = [545, 747, 949, 1151, 1353]
const SHOP_CARD_W = 186
const SHOP_CARD_Y = 930
const SHOP_CARD_H = 142
const SHOP_NAME_Y = 1043
const SHOP_NAME_H = 28

export function shopCardRects(width: number, height: number) {
  const s = width / BASE_WIDTH
  return SHOP_CARD_X.map((x) => ({
    card: clampRect(
      { x: Math.round(x * s), y: Math.round(SHOP_CARD_Y * s), width: Math.round(SHOP_CARD_W * s), height: Math.round(SHOP_CARD_H * s) },
      width,
      height
    ),
    name: clampRect(
      { x: Math.round(x * s), y: Math.round(SHOP_NAME_Y * s), width: Math.round(150 * s), height: Math.round(SHOP_NAME_H * s) },
      width,
      height
    )
  }))
}

/**
 * 窗口截图可能带系统标题栏：画面比 16:9 高出来的部分就是标题栏高度。
 */
export function titleBarOffset(width: number, height: number) {
  const expected = Math.round((width * 9) / 16)
  const extra = height - expected
  return extra > 0 && extra < 80 ? extra : 0
}

export function clampRect(r: Rect, width: number, height: number): Rect {
  const x = Math.max(0, Math.min(r.x, width - 1))
  const y = Math.max(0, Math.min(r.y, height - 1))
  return {
    x,
    y,
    width: Math.max(1, Math.min(r.width, width - x)),
    height: Math.max(1, Math.min(r.height, height - y))
  }
}

/**
 * 商店是不是自己的（看别人棋盘时商店会收起来）：
 * 「购买经验值」按钮是蓝底白字，偏蓝且明暗差别大；收起来时那里是草地/场景。
 */
export function shopVisible(bgra: Uint8Array, width: number, height: number) {
  const s = width / BASE_WIDTH
  const r = clampRect(
    { x: Math.round(345 * s), y: Math.round(935 * s), width: Math.round(175 * s), height: Math.round(55 * s) },
    width,
    height
  )
  let sb = 0
  let sr = 0
  let sl = 0
  let sl2 = 0
  let n = 0
  for (let y = r.y; y < r.y + r.height; y += 2) {
    for (let x = r.x; x < r.x + r.width; x += 2) {
      const i = (y * width + x) * 4
      const l = 0.114 * bgra[i] + 0.587 * bgra[i + 1] + 0.299 * bgra[i + 2]
      sb += bgra[i]
      sr += bgra[i + 2]
      sl += l
      sl2 += l * l
      n++
    }
  }
  if (!n) return false
  const std = Math.sqrt(Math.max(0, sl2 / n - (sl / n) ** 2))
  return sb / n - sr / n > 15 && std > 35
}

/** 区域平均亮度（0–255），用来判断商店格是不是空的 */
export function meanLuma(bgra: Uint8Array, width: number, r: Rect) {
  let sum = 0
  let n = 0
  for (let y = r.y; y < r.y + r.height; y += 2) {
    for (let x = r.x; x < r.x + r.width; x += 2) {
      const i = (y * width + x) * 4
      sum += 0.114 * bgra[i] + 0.587 * bgra[i + 1] + 0.299 * bgra[i + 2]
      n++
    }
  }
  return n ? sum / n : 0
}

/** 差值指纹（dHash，9×8 灰度 → 64 位，十六进制字符串） */
export function dHash(bgra: Uint8Array, width: number, r: Rect): string {
  const W = 9
  const H = 8
  const g: number[] = []
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      // 每格取区域平均
      const x0 = r.x + Math.floor((i * r.width) / W)
      const x1 = r.x + Math.max(Math.floor(((i + 1) * r.width) / W), Math.floor((i * r.width) / W) + 1)
      const y0 = r.y + Math.floor((j * r.height) / H)
      const y1 = r.y + Math.max(Math.floor(((j + 1) * r.height) / H), Math.floor((j * r.height) / H) + 1)
      let sum = 0
      let n = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const k = (y * width + x) * 4
          sum += 0.114 * bgra[k] + 0.587 * bgra[k + 1] + 0.299 * bgra[k + 2]
          n++
        }
      }
      g.push(n ? sum / n : 0)
    }
  }
  let bits = ''
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W - 1; i++) bits += g[j * W + i] > g[j * W + i + 1] ? '1' : '0'
  }
  let hex = ''
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16)
  return hex
}

export function hamming(a: string, b: string) {
  if (a.length !== b.length) return 64
  let d = 0
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16)
    while (x) {
      d += x & 1
      x >>= 1
    }
  }
  return d
}

/** 文件夹名里不能有的字符 */
export function safeDirName(s: string) {
  return s.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)
}

export interface VisionStatus {
  collecting: boolean
  tftRunning: boolean
  /** 最近一次找到的云顶窗口标题，没找到为 null */
  windowName: string | null
  /** 用户手动指定的窗口标题 */
  pinnedWindowName: string | null
  /** 最近看到的窗口标题（找不到云顶窗口时用来排查） */
  seenWindows: string[]
  lastCaptureAt: number | null
  lastBars: number
  inboxUnits: number
  inboxShop: number
  labeledUnits: number
  labeledShop: number
  dataDir: string
  error: string | null
}

export interface VisionItem {
  kind: 'unit' | 'shop'
  file: string
  /** data:image/png;base64,... */
  dataUrl: string
  /** 商店卡按名字条自动认出的英雄（chessId） */
  suggestion?: string
}

/** 标注：chessId，或 '_none' 表示不是棋子 */
export type VisionLabel = string
export const VISION_NONE = '_none'
