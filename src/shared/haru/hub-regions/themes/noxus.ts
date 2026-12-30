import { defineTheme } from '../types'

/** 诺克萨斯 · 不朽堡垒 */
export default defineTheme({
  key: 'noxus',
  name: '诺克萨斯',
  place: '不朽堡垒',
  latin: 'NOXUS',
  palette: {
    accent: '#e0303f',
    accent2: '#c9a27a',
    panel: 'rgba(22,16,18,.82)',
    ink: '#efe4d6',
    sky: ['#3a0d0f', '#0d0809']
  },
  material: 'iron',
  particle: 'embers',
  words: { start: '出征', cancel: '撤军', log: '前线军报', friends: '军团名册', banner: '统帅' },
  modes: 'arc',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [7, 8, 14, 50, 55, 69, 82, 91, 92, 119, 122, 233, 240, 360, 526, 799, 800],
  /** 面板角饰：city = 专属（assets/hub/corners/noxus.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
