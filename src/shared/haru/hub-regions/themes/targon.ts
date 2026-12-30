import { defineTheme } from '../types'

/** 巨神峰 · 星界神殿 */
export default defineTheme({
  key: 'targon',
  name: '巨神峰',
  place: '星界神殿',
  latin: 'TARGON',
  palette: {
    accent: '#c9b6ff',
    accent2: '#ffd27a',
    panel: 'rgba(22,20,52,.76)',
    ink: '#f1eeff',
    sky: ['#1a1446', '#05040f']
  },
  material: 'astral',
  particle: 'stars',
  words: { start: '登顶', cancel: '下山', log: '星谕', friends: '同登者', banner: '星灵' },
  modes: 'stairs',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [16, 44, 80, 89, 131, 142, 523],
  /** 面板角饰：city = 专属（assets/hub/corners/targon.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
