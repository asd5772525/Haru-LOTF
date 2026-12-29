import { L, defineTheme } from '../types'

/** 艾欧尼亚 · 普雷西典 */
export default defineTheme({
  key: 'ionia',
  name: '艾欧尼亚',
  place: '普雷西典',
  latin: 'IONIA',
  palette: {
    accent: '#3fd4b4',
    accent2: '#f3b6c8',
    panel: 'rgba(16,40,44,.72)',
    ink: '#f4efe6',
    sky: ['#2b2a52', '#0d1c26']
  },
  material: 'jade',
  particle: 'petals',
  words: { start: '启程', cancel: '止步', log: '灵笺', friends: '同行者', banner: '灵旗' },
  story: { title: '灵花志', unit: '夜', subtitle: '心如止水' },
  module: 'calm',
  modes: 'arc',
  friends: 'row',
  layout: {
    skins: L(30, 116, 340, 214),
    banner: L(382, 88, 120, 300),
    record: L(30, 344, 250, 186),
    module: L(292, 400, 170, 130),
    modes: L(20, 600, 470, 90),
    gate: L(510, 100, 370, 440),
    top5: L(900, 72, 360, 132),
    log: L(940, 224, 320, 226),
    friends: L(880, 470, 380, 160),
    strip: L(0, 704, 1280, 48)
  },
  decor: [
    { a: 'main', x: 860, y: 40, w: 420, z: 0, o: 0.9 },
    { a: '03', x: -40, y: 60, w: 520, z: 0, o: 0.85 },
    { a: '05', x: 820, y: 560, w: 110, z: 1 },
    { a: '07', x: 860, y: 380, w: 90, z: 1 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [
    11, 39, 43, 62, 64, 84, 85, 98, 103, 110, 134, 141, 157, 202, 238, 427, 497, 498, 777, 804, 875,
    876, 910
  ],
  /** 面板角饰：city = 专属（assets/hub/corners/ionia.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['motes']
})
