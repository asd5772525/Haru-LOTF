import { L, defineTheme } from '../types'

/** 巨神峰 · 星界神殿 */
export default defineTheme({
  key: 'targon',
  name: '巨神峰',
  place: '星界神殿',
  latin: 'TARGON',
  palette: {
    accent: '#c9b6ff',
    accent2: '#ffd27a',
    panel: 'rgba(22,20,52,.76)',
    ink: '#f1eeff',
    sky: ['#1a1446', '#05040f']
  },
  material: 'astral',
  particle: 'stars',
  words: { start: '登顶', cancel: '下山', log: '星谕', friends: '同登者', banner: '星灵' },
  story: { title: '星界纪', unit: '级', subtitle: '登峰之试' },
  module: 'stars',
  modes: 'stairs',
  friends: 'row',
  layout: {
    skins: L(30, 80, 300, 244),
    banner: L(344, 88, 150, 230),
    record: L(30, 340, 260, 190),
    module: L(300, 420, 250, 120),
    modes: L(300, 560, 560, 110),
    gate: L(570, 66, 360, 396),
    top5: L(940, 72, 330, 130),
    log: L(960, 218, 300, 240),
    friends: L(900, 480, 370, 140),
    strip: L(0, 704, 1280, 48)
  },
  decor: [
    { a: 'main', x: 500, y: 200, w: 640, z: 0, o: 0.6 },
    { a: '05', x: 260, y: 300, w: 160, z: 0, o: 0.8 },
    { a: '03', x: 980, y: 520, w: 180, z: 0, o: 0.6 }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [16, 44, 80, 89, 131, 142, 523],
  /** 面板角饰：city = 专属（assets/hub/corners/targon.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
