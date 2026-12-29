import { L, defineTheme } from '../types'

/** 恕瑞玛 · 太阳圆盘 */
export default defineTheme({
  key: 'shurima',
  name: '恕瑞玛',
  place: '太阳圆盘',
  latin: 'SHURIMA',
  palette: {
    accent: '#f3c34a',
    accent2: '#3fa3d9',
    panel: 'rgba(48,30,12,.74)',
    ink: '#fbf1dc',
    sky: ['#d98a2b', '#3a1d0b']
  },
  material: 'sandstone',
  particle: 'sand',
  words: { start: '崛起', cancel: '隐退', log: '神谕', friends: '同盟', banner: '飞升者' },
  story: { title: '太阳纪年', unit: '章', subtitle: '飞升之路' },
  module: 'hourglass',
  modes: 'row',
  friends: 'row',
  layout: {
    banner: L(30, 80, 200, 110),
    record: L(30, 204, 200, 300),
    skins: L(244, 150, 260, 330),
    module: L(244, 492, 260, 96),
    modes: L(20, 604, 490, 88),
    gate: L(510, 66, 300, 430),
    top5: L(840, 72, 420, 140),
    log: L(900, 226, 360, 204),
    friends: L(860, 448, 400, 170),
    strip: L(260, 704, 1000, 48)
  },
  decor: [
    { a: 'main', x: 320, y: 300, w: 680, z: 0, o: 0.6 },
    { a: '05', x: 560, y: 20, w: 200, z: 0, o: 0.9 },
    { a: '07', x: 820, y: 230, w: 90, z: 1 },
    { a: '07', x: 1210, y: 230, w: 90, z: 1, flip: true }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [15, 32, 33, 58, 75, 101, 163, 166, 268, 897, 950],
  /** 面板角饰：city = 专属（assets/hub/corners/shurima.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
