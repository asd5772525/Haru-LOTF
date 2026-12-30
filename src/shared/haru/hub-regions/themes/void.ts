import { defineTheme } from '../types'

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
  modes: 'arc',
  friends: 'list',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [31, 38, 90, 96, 121, 145, 161, 200, 421],
  /** 面板角饰：city = 专属（assets/hub/corners/void.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
