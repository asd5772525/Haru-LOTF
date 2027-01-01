/**
 * 1.6.100：各城邦画师皮肤框（skin-frame，画布 260×400）内部透明窗口的范围。
 * 由框图 alpha 从中心泛洪测得（阈值 60），原来所有框都按 30–230 × 30–370 铺原画，
 * 窗口小的框（弗雷尔卓德、恕瑞玛等）人物被框挡住一大半。原画按窗口铺、四周各多压 4px 到框下。
 * 换框图后重新测：scripts 里没有工具，参考 CHANGELOG 1.6.100。
 */
export const SKIN_FRAME_CANVAS = { w: 260, h: 400 } as const

/** [left, top, right, bottom]，单位为画布像素 */
export const SKIN_FRAME_WINDOW: Record<string, readonly [number, number, number, number]> = {
  bandle: [52, 56, 214, 361],
  bilgewater: [58, 70, 201, 340],
  demacia: [63, 118, 196, 344],
  freljord: [81, 94, 177, 296],
  ionia: [61, 71, 199, 332],
  ixtal: [56, 53, 208, 359],
  noxus: [45, 39, 211, 354],
  piltover: [50, 58, 209, 344],
  runeterra: [75, 80, 183, 345],
  shadowisles: [71, 98, 188, 352],
  shurima: [86, 107, 172, 331],
  targon: [75, 83, 183, 324],
  void: [63, 129, 199, 351],
  zaun: [76, 94, 180, 324]
}

const DEFAULT_WINDOW = [30, 30, 230, 370] as const

/** 原画在框里的位置（百分比），四周多压 pad 像素 */
export function skinArtBox(regionKey: string | null | undefined, pad = 4) {
  const [l, t, r, b] = SKIN_FRAME_WINDOW[regionKey ?? ''] ?? DEFAULT_WINDOW
  const { w, h } = SKIN_FRAME_CANVAS
  const L = Math.max(0, l - pad)
  const T = Math.max(0, t - pad)
  const R = Math.min(w, r + 1 + pad)
  const B = Math.min(h, b + 1 + pad)
  const pct = (v: number, d: number) => `${((v / d) * 100).toFixed(2)}%`
  return { left: pct(L, w), top: pct(T, h), width: pct(R - L, w), height: pct(B - T, h) }
}
