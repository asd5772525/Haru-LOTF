import { L, defineTheme } from '../types'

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
  story: { title: '丛林秘史', unit: '章', subtitle: '元素觉醒' },
  module: 'elements',
  modes: 'row',
  friends: 'row',
  layout: {
    record: L(30, 86, 260, 274),
    banner: L(300, 86, 150, 274),
    top5: L(20, 378, 440, 120),
    modes: L(20, 516, 440, 100),
    gate: L(480, 66, 320, 384),
    module: L(470, 540, 340, 84),
    skins: L(920, 80, 340, 284),
    log: L(940, 378, 320, 212),
    friends: L(880, 600, 390, 96),
    strip: L(0, 704, 1280, 48)
  },
  decor: [
    { a: 'main', x: 360, y: 200, w: 560, z: 0, o: 0.7 },
    { a: '07', x: 820, y: 360, w: 110, z: 0, o: 0.8 },
    { a: '03', x: 420, y: 470, w: 160, z: 0, o: 0.7 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [54, 72, 76, 107, 143, 246, 518, 902],
  /** 面板角饰：city = 专属（assets/hub/corners/ixtal.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
