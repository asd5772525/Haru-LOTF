import { type ModuleFn, clamp01 } from './util'

/** 篝火 · 休息 */
export const campfire: ModuleFn = ({ today }) => {
  const sec = today.reduce((s, g) => s + g.duration, 0)
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  const long = sec >= 3 * 3600
  return {
    title: '篝火 · 休息',
    value: h ? `${h} 小时 ${m} 分` : `${m} 分钟`,
    sub: long ? '今天征战够久了，烤烤火再出发' : '今天的征途刚开始',
    progress: clamp01(sec / (4 * 3600))
  }
}
