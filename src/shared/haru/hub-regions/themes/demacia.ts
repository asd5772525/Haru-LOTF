import { L, defineTheme } from '../types'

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
  story: { title: '王国编年史', unit: '卷', subtitle: '永不退缩' },
  module: 'honor',
  modes: 'row',
  friends: 'row',
  layout: {
    strip: L(340, 66, 600, 38),
    banner: L(30, 80, 160, 300),
    record: L(30, 392, 330, 170),
    module: L(20, 576, 270, 116),
    gate: L(470, 110, 340, 440),
    modes: L(300, 622, 610, 80),
    skins: L(940, 80, 320, 330),
    log: L(920, 420, 340, 150),
    top5: L(200, 110, 240, 260),
    friends: L(920, 580, 340, 116)
  },
  roles: { banner: '07', flag: '07', corner: '13', seal: '01' },
  decor: [
    { a: 'main', x: 280, y: 60, w: 720, z: 0, o: 0.55 },
    { a: '12', x: 520, y: 470, w: 240, z: 0, o: 0.8 },
    { a: '07', x: 420, y: 160, w: 80, z: 1 },
    { a: '07', x: 780, y: 160, w: 80, z: 1, flip: true }
  ],
  /** 出身英雄（官方宇宙站阵营） */
  champions: [3, 5, 10, 25, 37, 59, 67, 78, 86, 99, 102, 114, 133, 517, 805],
  /** 面板角饰：city = 专属（assets/hub/corners/demacia.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
