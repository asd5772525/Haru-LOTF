import { defineTheme } from '../types'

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
  modes: 'arc',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [
    11, 39, 43, 62, 64, 84, 85, 98, 103, 110, 134, 141, 157, 202, 238, 427, 497, 498, 777, 804, 875,
    876, 910
  ],
  /** 面板角饰：city = 专属（assets/hub/corners/ionia.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
