import { defineTheme } from '../types'

/** 德玛西亚 · 雄都 */
export default defineTheme({
  key: 'demacia',
  name: '德玛西亚',
  place: '雄都',
  latin: 'DEMACIA',
  palette: {
    accent: '#f0c75e',
    accent2: '#d6e4ff',
    panel: 'rgba(20,32,58,.74)',
    ink: '#fbf6ea',
    sky: ['#6e9bd6', '#1a2a46']
  },
  material: 'marble',
  particle: 'motes',
  words: {
    start: '为了德玛西亚',
    cancel: '收剑',
    log: '王庭公告',
    friends: '骑士团',
    banner: '旗手'
  },
  modes: 'row',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [3, 5, 10, 25, 37, 59, 67, 78, 86, 99, 102, 114, 133, 517, 805],
  /** 面板角饰：city = 专属（assets/hub/corners/demacia.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
