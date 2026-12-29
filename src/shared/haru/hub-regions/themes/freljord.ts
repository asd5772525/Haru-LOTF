import { L, defineTheme } from '../types'

/** 弗雷尔卓德 · 嚎哭深渊 */
export default defineTheme({
  key: 'freljord',
  name: '弗雷尔卓德',
  place: '嚎哭深渊',
  latin: 'FRELJORD',
  palette: {
    accent: '#5ee0ff',
    accent2: '#e7d3a8',
    panel: 'rgba(14,30,44,.74)',
    ink: '#eef6fb',
    sky: ['#0b2a44', '#06121c']
  },
  material: 'ice',
  particle: 'snow',
  words: {
    start: '吹响号角',
    cancel: '收兵',
    log: '冰原口信',
    friends: '部落同袍',
    banner: '部落'
  },
  story: { title: '冰原史诗', unit: '节', subtitle: '寒风中的弓' },
  module: 'campfire',
  modes: 'arc',
  friends: 'row',
  layout: {
    banner: L(20, 80, 140, 330),
    skins: L(176, 88, 340, 206),
    record: L(170, 318, 250, 190),
    module: L(430, 380, 120, 150),
    modes: L(20, 592, 450, 96),
    gate: L(560, 76, 420, 420),
    top5: L(990, 72, 280, 124),
    log: L(1006, 210, 264, 236),
    friends: L(940, 504, 330, 150),
    strip: L(0, 704, 1280, 48)
  },
  decor: [
    { a: 'main', x: 0, y: 120, w: 560, z: 0, o: 0.75 },
    { a: '08', x: 1040, y: 60, w: 150, z: 0, o: 0.8 },
    { a: '05', x: 470, y: 280, w: 120, z: 1 },
    { a: '05', x: 940, y: 420, w: 100, z: 1 },
    { a: '07', x: -20, y: 470, w: 90, z: 1 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [2, 20, 22, 23, 34, 48, 77, 79, 106, 113, 127, 150, 201, 516, 893],
  /** 面板角饰：city = 专属（assets/hub/corners/freljord.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
