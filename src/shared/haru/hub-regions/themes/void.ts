import { L, defineTheme } from '../types'

/** 虚空 · 裂隙 */
export default defineTheme({
  key: 'void',
  name: '虚空',
  place: '裂隙',
  latin: 'THE VOID',
  palette: {
    accent: '#c45cff',
    accent2: '#4ff0ff',
    panel: 'rgba(26,10,40,.8)',
    ink: '#f1e6ff',
    sky: ['#2a0b44', '#05020a']
  },
  material: 'chitin',
  particle: 'void',
  words: {
    start: '吞噬',
    cancel: '闭合',
    log: '虚空低语',
    friends: '共生体',
    banner: '虚空之子'
  },
  story: { title: '裂隙观测', unit: '号', subtitle: '深渊凝视' },
  module: 'evolve',
  modes: 'arc',
  friends: 'list',
  layout: {
    strip: L(420, 66, 440, 32),
    banner: L(30, 80, 250, 92),
    record: L(30, 182, 260, 190),
    skins: L(30, 382, 280, 250),
    module: L(30, 642, 290, 56),
    gate: L(390, 96, 500, 500),
    modes: L(330, 664, 590, 76),
    top5: L(900, 72, 370, 112),
    log: L(930, 192, 340, 230),
    friends: L(930, 432, 340, 228)
  },
  decor: [
    { a: 'main', x: 160, y: 200, w: 960, z: 0, o: 0.45 },
    { a: '07', x: 860, y: 320, w: 120, z: 0, o: 0.7 },
    { a: '08', x: 300, y: 300, w: 90, z: 0, o: 0.7 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [31, 38, 90, 96, 121, 145, 161, 200, 421],
  /** 面板角饰：city = 专属（assets/hub/corners/void.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
