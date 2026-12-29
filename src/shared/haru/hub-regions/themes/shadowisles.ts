import { L, defineTheme } from '../types'

/** 暗影岛 · 破败王城 */
export default defineTheme({
  key: 'shadowisles',
  name: '暗影岛',
  place: '破败王城',
  latin: 'SHADOW ISLES',
  palette: {
    accent: '#5fffd0',
    accent2: '#bfc7c4',
    panel: 'rgba(10,22,22,.82)',
    ink: '#e4efea',
    sky: ['#0f2a2a', '#040808']
  },
  material: 'tomb',
  particle: 'mist',
  words: { start: '起灵', cancel: '安息', log: '亡者低语', friends: '亲属', banner: '亡魂' },
  story: { title: '厄运之夜', unit: '夜', subtitle: '黑雾降临' },
  module: 'souls',
  modes: 'arc',
  friends: 'row',
  layout: {
    record: L(30, 80, 160, 300),
    banner: L(200, 80, 130, 300),
    skins: L(30, 396, 300, 204),
    module: L(340, 420, 120, 180),
    modes: L(20, 620, 520, 76),
    gate: L(460, 66, 360, 474),
    top5: L(880, 72, 390, 120),
    log: L(900, 206, 370, 232),
    friends: L(880, 450, 390, 170),
    strip: L(560, 704, 710, 48)
  },
  decor: [
    { a: 'main', x: 300, y: 250, w: 700, z: 0, o: 0.55 },
    { a: '03', x: -40, y: 380, w: 260, z: 0, o: 0.6 },
    { a: '08', x: 420, y: 430, w: 70, z: 1 },
    { a: '08', x: 800, y: 430, w: 70, z: 1, flip: true }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [30, 57, 60, 83, 120, 234, 412, 429, 711, 887],
  /** 面板角饰：city = 专属（assets/hub/corners/shadowisles.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['fog', 'brazier']
})
