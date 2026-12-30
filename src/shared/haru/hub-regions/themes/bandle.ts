import { defineTheme } from '../types'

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
  modes: 'row',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [17, 18, 42, 45, 68, 117, 350],
  /** 面板角饰：city = 专属（assets/hub/corners/bandle.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
