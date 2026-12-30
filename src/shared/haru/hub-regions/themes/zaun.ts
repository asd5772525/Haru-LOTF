import { defineTheme } from '../types'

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
  modes: 'row',
  friends: 'list',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [6, 19, 27, 29, 36, 40, 53, 112, 115, 154, 221, 222, 245, 888],
  /** 面板角饰：city = 专属（assets/hub/corners/zaun.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
