import { defineComp } from './types'

/** 班德尔城 */
export default defineComp({
  verb: '敲敲蘑菇',
  core: { x: 528, y: 404, size: 224 },
  landmark: { x: 390, y: 88, w: 500, h: 380 },
  side: 'right',
  top5Label: '本版前五 · 蘑菇圈',
  logTitle: '小道消息',
  recordInk: 'dark',
  recordText: { top: 18, height: 26 },
  friendsLabel: '萤火伙伴',
  shade: 'both'
})
