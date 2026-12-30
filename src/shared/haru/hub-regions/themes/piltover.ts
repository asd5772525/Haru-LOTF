import { defineTheme } from '../types'

/** 皮尔特沃夫 · 进步之城 */
export default defineTheme({
  key: 'piltover',
  name: '皮尔特沃夫',
  place: '进步之城',
  latin: 'PILTOVER',
  palette: {
    accent: '#4fc3ff',
    accent2: '#d9a441',
    panel: 'rgba(18,28,40,.78)',
    ink: '#f3efe6',
    sky: ['#24365a', '#0b111c']
  },
  material: 'brass',
  particle: 'sparks',
  words: { start: '启动', cancel: '暂停', log: '电报', friends: '联络人', banner: '执法官' },
  modes: 'row',
  friends: 'grid',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [51, 61, 74, 81, 126, 147, 164, 254],
  /** 面板角饰：city = 专属（assets/hub/corners/piltover.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
