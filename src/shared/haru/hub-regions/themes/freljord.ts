import { defineTheme } from '../types'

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
  modes: 'arc',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [2, 20, 22, 23, 34, 48, 77, 79, 106, 113, 127, 150, 201, 516, 893],
  /** 面板角饰：city = 专属（assets/hub/corners/freljord.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
