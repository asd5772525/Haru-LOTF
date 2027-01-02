/**
 * 1.6.104：对局内提示卡片的「框」令牌（HintFrame）。
 * 每个城邦只写令牌：配色、外形、角件 / 装饰件清单和位置、徽记 / 正文 / 落款的偏移；
 * 结构（卡片层次、装饰件放在哪一层）统一在 HintCard + HintFrame 里。
 * 城邦自己的 <style> 只留纹理类样式（文字颜色、标签外形、CSS 装饰件的画法）。
 */

/** 数字按 px，字符串原样（如 'auto'、'1.5px'） */
export type HintLen = number | string

/** 装饰件的摆放：只管位置 / 大小 / 透明度 / 层级 / 翻转 */
export type HintPlace = {
  left?: HintLen
  right?: HintLen
  top?: HintLen
  bottom?: HintLen
  inset?: HintLen
  width?: HintLen
  height?: HintLen
  opacity?: number
  z?: number
  transform?: string
}

/** 装饰件：a = 城邦素材编号（图片），没有 a 的是纯 CSS 装饰（画法写在城邦 <style> 里） */
export type HintDecor = { a?: string; cls: string; at?: HintPlace }

export type HintFrameTokens = {
  /** [开局标题, 阵亡标题] */
  titles: [string, string]
  /** 主色 / 副色 / 文字色 */
  a: string
  a2: string
  ink: string
  /** 卡片外形（clip-path），不写 = 矩形 */
  shape?: string
  /** 装备槽外形（clip-path）或圆角 */
  slot?: string
  slotr?: string
  /** 外框描边的填充 */
  frame: string
  /** 卡片底（::after 的 background） */
  fill: string
  /** 外框 / 底 / 主图的圆角（::before、::after、.bg） */
  radius?: string
  decor: HintDecor[]
  /** 徽记位置（默认 left 12 top 30，72×72） */
  crest?: { left?: HintLen; top?: HintLen; size?: HintLen }
  /** 正文区偏移（默认 top 10 right 14） */
  body?: { top?: HintLen; right?: HintLen }
  /** 标题行（和标签行）给右上装饰件让位 */
  head?: { padRight?: HintLen; marginRight?: HintLen }
  /** 落款偏移（默认 left 14 right 16 bottom 6） */
  ft?: { left?: HintLen; right?: HintLen; bottom?: HintLen }
}
