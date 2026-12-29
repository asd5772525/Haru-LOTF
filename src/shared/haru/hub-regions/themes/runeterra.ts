import { L, defineTheme } from '../types'

/** 符文之地 · 流浪者神龛 */
export default defineTheme({
  key: 'runeterra',
  name: '符文之地',
  place: '流浪者神龛',
  latin: 'RUNETERRA',
  palette: {
    accent: '#e6c27a',
    accent2: '#5fe3d0',
    panel: 'rgba(16,18,44,.8)',
    ink: '#eef0ff',
    sky: ['#18184a', '#04040e']
  },
  material: 'astral',
  particle: 'motes',
  words: { start: '启程', cancel: '驻足', log: '旅人札记', friends: '同行者', banner: '流浪者' },
  story: { title: '无归之路', unit: '程', subtitle: '四海为家' },
  module: 'stars',
  modes: 'arc',
  friends: 'list',
  layout: {
    record: L(30, 80, 160, 300),
    banner: L(200, 80, 130, 300),
    skins: L(30, 396, 300, 204),
    module: L(340, 420, 120, 180),
    modes: L(20, 620, 520, 76),
    gate: L(460, 66, 360, 474),
    top5: L(880, 72, 390, 120),
    log: L(900, 206, 370, 232),
    friends: L(880, 450, 390, 170),
    strip: L(560, 704, 710, 48)
  },
  decor: [
    { a: 'main', x: 280, y: 230, w: 720, z: 0, o: 0.55 },
    { a: '13', x: -30, y: 400, w: 240, z: 0, o: 0.6 },
    { a: '08', x: 420, y: 430, w: 74, z: 1 },
    { a: '08', x: 800, y: 430, w: 74, z: 1, flip: true },
    { a: '05', x: 1150, y: 560, w: 130, z: 0, o: 0.7 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [
    1, 9, 12, 13, 24, 26, 28, 35, 56, 63, 105, 136, 203, 223, 235, 236, 266, 267, 432, 901, 904
  ],
  /** 面板角饰：city = 专属（assets/hub/corners/runeterra.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['fog', 'arch', 'brazier', 'motes']
})
