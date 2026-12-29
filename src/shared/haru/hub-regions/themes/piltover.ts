import { L, defineTheme } from '../types'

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
  story: { title: '进步日志', unit: '号', subtitle: '海克斯之光' },
  module: 'efficiency',
  modes: 'row',
  friends: 'grid',
  layout: {
    banner: L(30, 80, 210, 100),
    record: L(30, 190, 320, 226),
    skins: L(362, 150, 220, 310),
    module: L(30, 428, 320, 100),
    modes: L(20, 604, 570, 88),
    gate: L(604, 86, 380, 440),
    top5: L(1000, 72, 270, 150),
    log: L(992, 236, 278, 214),
    friends: L(992, 460, 278, 230),
    strip: L(0, 708, 1280, 44)
  },
  decor: [
    { a: 'main', x: 560, y: 290, w: 720, z: 0, o: 0.55 },
    { a: '07', x: 900, y: 40, w: 130, z: 0, o: 0.8 },
    { a: '03', x: 260, y: 66, w: 220, z: 0, o: 0.7 },
    { a: '08', x: 570, y: 420, w: 70, z: 1 },
    { a: '08', x: 950, y: 420, w: 70, z: 1, flip: true }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [51, 61, 74, 81, 126, 147, 164, 254],
  /** 面板角饰：city = 专属（assets/hub/corners/piltover.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
