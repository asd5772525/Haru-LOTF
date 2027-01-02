/**
 * 城邦指挥台「场景物件」构图。没有矩形面板：信息写在画师画的场景物件上
 * （obj/record、top5、skin-frame、friend、link、bullet、seal），坐标都是 1280×760 舞台像素。
 *
 * 1.6.84：物件全部换成画师素材（不再用 CSS 画仪表、舵轮、灯笼……），版式统一成左右两栏：
 * 一栏「战绩 + 好友」，另一栏「前五 + 皮肤 + 播报」，两栏底部都落在核心的水平线上，
 * 左右分量对称；每个城邦只决定战绩在哪一侧（side）和各处的叫法。
 */
import type { Box } from '../types'

export interface Pos {
  x: number
  y: number
}

export interface RegionComp {
  /** 核心下面那行的动词（例：轻触灵莲） */
  verb: string
  /** 核心（正方形） */
  core: Pos & { size: number }
  /** 主建筑（悬浮在核心上方） */
  landmark: Box
  /** 战绩 + 好友放在哪一侧；另一侧放前五 + 皮肤 + 播报 */
  side: 'left' | 'right'
  top5Label: string
  logTitle: string
  friendsLabel: string
  /** 战绩物件中央是浅色底（纸、石板、表盘）时用深色字 */
  recordInk?: 'dark'
  /** 战绩字的位置（占物件高度的百分比），画上的干净区不在正中时用 */
  recordText?: { top: number; height: number }
  /** 皮肤的叫法（诺克萨斯：战甲） */
  skinWord?: string
  /** 额外压暗（亮色背景的城邦用，保证文字可读） */
  shade?: 'left' | 'right' | 'both'
}

/** 构图简写 */
export const defineComp = (c: RegionComp) => c

/** 两栏版式（舞台像素） */
export const COL_W = 330
export const COL_PAD = 40
export const LAYOUT = {
  record: { y: 84, size: 236 },
  friends: { y: 476 },
  top5: { y: 80 },
  skins: { y: 244, w: 100, h: 154, gap: 15 },
  log: { y: 476 }
} as const

/**
 * 1.6.109：云顶模式版式。战绩那一栏 = 近况（record 物件写均名）+ 近五局；
 * 另一栏 = 国服头部阵容（五个 top5 物件放主 C）+ 选中阵容的棋子 / 羁绊 + 播报（播报位置不变）。
 */
export const TFT_LAYOUT = {
  record: { y: 78, size: 196 },
  games: { y: 320, row: 58 },
  lineups: { y: 80, detail: 164 },
  log: { y: 476 }
} as const

/** 栏的左边 x */
export function colX(side: 'left' | 'right'): number {
  return side === 'left' ? COL_PAD : 1280 - COL_PAD - COL_W
}
