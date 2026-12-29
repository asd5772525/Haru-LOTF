import { L, defineTheme } from '../types'

/** 比尔吉沃特 · 屠宰码头 */
export default defineTheme({
  key: 'bilgewater',
  name: '比尔吉沃特',
  place: '屠宰码头',
  latin: 'BILGEWATER',
  palette: {
    accent: '#ffb347',
    accent2: '#3fc1b0',
    panel: 'rgba(30,22,14,.8)',
    ink: '#f6ecd9',
    sky: ['#1b2b3a', '#081016']
  },
  material: 'wood',
  particle: 'rain',
  words: { start: '起锚', cancel: '落帆', log: '航海日志', friends: '船员', banner: '悬赏' },
  story: { title: '港口传闻', unit: '幕', subtitle: '血港风暴' },
  module: 'bounty',
  modes: 'row',
  friends: 'row',
  layout: {
    skins: L(30, 86, 340, 196),
    banner: L(30, 292, 160, 250),
    record: L(200, 300, 200, 242),
    module: L(30, 552, 370, 58),
    modes: L(20, 620, 450, 76),
    gate: L(430, 86, 420, 446),
    top5: L(880, 72, 390, 140),
    log: L(900, 222, 370, 218),
    friends: L(880, 450, 390, 160),
    strip: L(0, 704, 1280, 48)
  },
  decor: [
    { a: 'main', x: 300, y: 330, w: 760, z: 0, o: 0.6 },
    { a: '03', x: 880, y: 40, w: 300, z: 0, o: 0.6 },
    { a: '07', x: 1180, y: 300, w: 110, z: 1 },
    { a: '05', x: 330, y: 480, w: 90, z: 1 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [4, 21, 41, 104, 111, 420, 555, 895],
  /** 面板角饰：city = 专属（assets/hub/corners/bilgewater.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
