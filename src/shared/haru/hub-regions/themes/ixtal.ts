import { defineTheme } from '../types'

/** 以绪塔尔 · 伊沙卡安 */
export default defineTheme({
  key: 'ixtal',
  name: '以绪塔尔',
  place: '伊沙卡安',
  latin: 'IXTAL',
  palette: {
    accent: '#41e0a0',
    accent2: '#ffb347',
    panel: 'rgba(12,34,24,.76)',
    ink: '#effbf3',
    sky: ['#2f6a4a', '#0a1a12']
  },
  material: 'temple',
  particle: 'leaves',
  words: { start: '唤醒元素', cancel: '隐匿', log: '秘录', friends: '守护者', banner: '元素使' },
  modes: 'row',
  friends: 'row',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [54, 72, 76, 107, 143, 246, 518, 902],
  /** 面板角饰：city = 专属（assets/hub/corners/ixtal.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
