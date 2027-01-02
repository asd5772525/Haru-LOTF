import type { HintFrameTokens, HintLen, HintPlace } from './hint-types'

const len = (v: HintLen) => (typeof v === 'number' ? `${v}px` : v)
/** 令牌里为了好读换了行的长值（polygon / 渐变）压成一行再放进行内样式 */
const flat = (v: string) => v.replace(/\s+/g, ' ').trim()

/** 框令牌 → 卡片根节点上的 CSS 变量（共用样式里用 var(--x, 默认值) 读） */
export function frameVars(t: HintFrameTokens): Record<string, string> {
  const v: Record<string, string> = {
    '--a': t.a,
    '--a2': t.a2,
    '--ink': t.ink,
    '--frame': flat(t.frame),
    '--fill': flat(t.fill)
  }
  if (t.shape) v['--shape'] = flat(t.shape)
  if (t.slot) v['--slot'] = flat(t.slot)
  if (t.slotr) v['--slotr'] = t.slotr
  if (t.radius) v['--radius'] = t.radius
  const put = (k: string, x: HintLen | undefined) => {
    if (x !== undefined) v[k] = len(x)
  }
  put('--crest-l', t.crest?.left)
  put('--crest-t', t.crest?.top)
  put('--crest-s', t.crest?.size)
  put('--body-t', t.body?.top)
  put('--body-r', t.body?.right)
  put('--hd-pr', t.head?.padRight)
  put('--head-mr', t.head?.marginRight)
  put('--ft-l', t.ft?.left)
  put('--ft-r', t.ft?.right)
  put('--ft-b', t.ft?.bottom)
  return v
}

/** 装饰件摆放 → 行内样式 */
export function placeStyle(p: HintPlace | undefined): Record<string, string> {
  if (!p) return {}
  const s: Record<string, string> = {}
  for (const k of ['left', 'right', 'top', 'bottom', 'inset', 'width', 'height'] as const) {
    const x = p[k]
    if (x !== undefined) s[k] = len(x)
  }
  if (p.opacity !== undefined) s.opacity = String(p.opacity)
  if (p.z !== undefined) s.zIndex = String(p.z)
  if (p.transform) s.transform = p.transform
  return s
}
