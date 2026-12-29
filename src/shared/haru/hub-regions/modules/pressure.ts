import { type ModuleFn, clamp01 } from './util'

/** 化合压力 · 上头 */
export const pressure: ModuleFn = ({ streak }) => {
  const lose = streak < 0 ? -streak : 0
  return {
    title: '化合压力 · 上头',
    value: lose ? `连败 ${lose}` : '状态稳定',
    sub: lose >= 3 ? '压力过高，先泄压休息' : lose ? '注意别上头' : '压力正常',
    progress: clamp01(lose / 4)
  }
}
