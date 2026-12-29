import { L, defineTheme } from '../types'

/** 祖安 · 炼金底城 */
export default defineTheme({
  key: 'zaun',
  name: '祖安',
  place: '炼金底城',
  latin: 'ZAUN',
  palette: {
    accent: '#7dff4a',
    accent2: '#ff4fb4',
    panel: 'rgba(16,24,16,.8)',
    ink: '#e9f3e2',
    sky: ['#18301a', '#070b07']
  },
  material: 'rust',
  particle: 'smog',
  words: { start: '点火', cancel: '泄压', log: '地下电台', friends: '帮派', banner: '通缉' },
  story: { title: '底城纪事', unit: '号', subtitle: '绿烟之下' },
  module: 'pressure',
  modes: 'row',
  friends: 'list',
  layout: {
    banner: L(20, 80, 200, 190),
    record: L(20, 280, 220, 250),
    gate: L(250, 86, 400, 446),
    skins: L(680, 116, 260, 370),
    module: L(680, 500, 260, 92),
    modes: L(20, 612, 630, 84),
    top5: L(960, 72, 310, 120),
    log: L(960, 200, 310, 230),
    friends: L(960, 440, 310, 240),
    strip: L(660, 704, 610, 48)
  },
  decor: [
    { a: 'main', x: 120, y: 260, w: 900, z: 0, o: 0.5 },
    { a: '07', x: 640, y: 40, w: 110, z: 0, o: 0.8 },
    { a: '08', x: 620, y: 470, w: 70, z: 1 },
    { a: '05', x: 220, y: 520, w: 90, z: 1 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [6, 19, 27, 29, 36, 40, 53, 112, 115, 154, 221, 222, 245, 888],
  /** 面板角饰：city = 专属（assets/hub/corners/zaun.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city',
  /** 氛围件（1.6.79） */
  atmos: ['fog']
})
