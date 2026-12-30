import { defineTheme } from '../types'

/** 比尔吉沃特 · 屠宰码头 */
export default defineTheme({
  key: 'bilgewater',
  name: '比尔吉沃特',
  place: '屠宰码头',
  latin: 'BILGEWATER',
  palette: {
    accent: '#ffb347',
    accent2: '#3fc1b0',
    panel: 'rgba(30,22,14,.8)',
    ink: '#f6ecd9',
    sky: ['#1b2b3a', '#081016']
  },
  material: 'wood',
  particle: 'rain',
  words: { start: '起锚', cancel: '落帆', log: '航海日志', friends: '船员', banner: '悬赏' },
  modes: 'row',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [4, 21, 41, 104, 111, 420, 555, 895],
  /** 面板角饰：city = 专属（assets/hub/corners/bilgewater.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
