import { defineTheme } from '../types'

/** 恕瑞玛 · 太阳圆盘 */
export default defineTheme({
  key: 'shurima',
  name: '恕瑞玛',
  place: '太阳圆盘',
  latin: 'SHURIMA',
  palette: {
    accent: '#f3c34a',
    accent2: '#3fa3d9',
    panel: 'rgba(48,30,12,.74)',
    ink: '#fbf1dc',
    sky: ['#d98a2b', '#3a1d0b']
  },
  material: 'sandstone',
  particle: 'sand',
  words: { start: '崛起', cancel: '隐退', log: '神谕', friends: '同盟', banner: '飞升者' },
  modes: 'row',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [15, 32, 33, 58, 75, 101, 163, 166, 268, 897, 950],
  /** 面板角饰：city = 专属（assets/hub/corners/shurima.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
