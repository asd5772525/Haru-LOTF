import { type ModuleFn, clamp01, mins } from './util'

/** 风沙沙漏 · 征途 */
export const hourglass: ModuleFn = ({ today }) => {
  const avg = today.length ? today.reduce((s, g) => s + g.duration, 0) / today.length : 0
  return {
    title: '风沙沙漏 · 征途',
    value: `今日 ${today.length} 场`,
    sub: today.length ? `平均 ${mins(avg)} 分钟` : '今天还没出征',
    progress: clamp01(today.length / 10)
  }
}
