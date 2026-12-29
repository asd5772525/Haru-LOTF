import { L, defineTheme } from '../types'

/** 班德尔城 · 巨树村落 */
export default defineTheme({
  key: 'bandle',
  name: '班德尔城',
  place: '巨树村落',
  latin: 'BANDLE CITY',
  palette: {
    accent: '#ffcf4a',
    accent2: '#ff7a59',
    panel: 'rgba(40,32,14,.72)',
    ink: '#fff8e6',
    sky: ['#7cc2e8', '#2a4a26']
  },
  material: 'meadow',
  particle: 'fireflies',
  words: {
    start: '出发冒险',
    cancel: '回家',
    log: '小道消息',
    friends: '小伙伴',
    banner: '约德尔人'
  },
  story: { title: '约德尔游记', unit: '页', subtitle: '奥妙之旅' },
  module: 'stickers',
  modes: 'row',
  friends: 'row',
  layout: {
    skins: L(30, 88, 280, 244),
    banner: L(322, 80, 160, 130),
    record: L(322, 220, 140, 172),
    module: L(560, 90, 240, 140),
    top5: L(820, 72, 450, 112),
    gate: L(470, 300, 340, 320),
    log: L(950, 200, 320, 224),
    friends: L(860, 440, 410, 152),
    modes: L(20, 620, 450, 84),
    strip: L(0, 708, 1280, 44)
  },
  decor: [
    { a: 'main', x: 180, y: 40, w: 900, z: 0, o: 0.7 },
    { a: '07', x: 1120, y: 40, w: 140, z: 0, o: 0.8 },
    { a: '05', x: 420, y: 560, w: 100, z: 1 },
    { a: '05', x: 790, y: 580, w: 80, z: 1 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [17, 18, 42, 45, 68, 117, 350],
  /** 面板角饰：city = 专属（assets/hub/corners/bandle.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['motes']
})
