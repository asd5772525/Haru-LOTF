import { defineTheme } from '../types'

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
  modes: 'arc',
  friends: 'list',
  /** 出身英雄（官方宇宙站阵营） */
  champions: [
    1, 9, 12, 13, 24, 26, 28, 35, 56, 63, 105, 136, 203, 223, 235, 236, 266, 267, 432, 901, 904
  ],
  /** 面板角饰：city = 专属（assets/hub/corners/runeterra.webp），laurel = 月桂，gold = 金纹 */
  corner: 'city'
})
