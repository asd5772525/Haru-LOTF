import { defineTheme } from '../types'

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
  modes: 'arc',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [30, 57, 60, 83, 120, 234, 412, 429, 711, 887],
  /** 面板角饰：city = 专属（assets/hub/corners/shadowisles.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
