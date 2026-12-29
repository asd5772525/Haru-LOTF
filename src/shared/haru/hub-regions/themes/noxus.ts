import { L, defineTheme } from '../types'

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
  story: { title: '战记', unit: '章', subtitle: '铁血之路' },
  module: 'conquest',
  modes: 'arc',
  friends: 'row',
  layout: {
    banner: L(30, 80, 150, 320),
    record: L(190, 110, 180, 300),
    skins: L(30, 410, 340, 190),
    modes: L(20, 612, 430, 84),
    gate: L(440, 86, 400, 464),
    module: L(470, 628, 340, 56),
    top5: L(920, 72, 340, 112),
    log: L(920, 192, 340, 228),
    friends: L(920, 430, 340, 176),
    strip: L(460, 700, 800, 50)
  },
  decor: [
    { a: 'main', x: 250, y: 330, w: 780, z: 0, o: 0.55 },
    { a: '07', x: 360, y: 300, w: 120, z: 0, o: 0.7 },
    { a: '07', x: 800, y: 300, w: 120, z: 0, o: 0.7, flip: true },
    { a: '10', x: -30, y: 500, w: 110, z: 1 },
    { a: '10', x: 1200, y: 500, w: 110, z: 1, flip: true }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [7, 8, 14, 50, 55, 69, 82, 91, 92, 119, 122, 233, 240, 360, 526, 799, 800],
  /** 面板角饰：city = 专属（assets/hub/corners/noxus.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['arch']
})
