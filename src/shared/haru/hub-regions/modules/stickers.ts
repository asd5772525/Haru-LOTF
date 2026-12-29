import { type ModuleFn } from './util'

/** 冒险记 · 收集 */
export const stickers: ModuleFn = ({ today, tw }) => {
  let n = 0
  if (tw > 0) n++
  if (today.some((g) => g.multiKill >= 3)) n++
  if (today.some((g) => g.deaths === 0)) n++
  if (today.some((g) => g.kills + g.assists >= 20)) n++
  if (today.length >= 5) n++
  return {
    title: '冒险记 · 收集',
    value: `${n} 枚`,
    sub: n ? `今天解锁 ${n} 枚贴纸` : '今天还没有贴纸',
    progress: n / 5,
    segments: { total: 5, filled: n }
  }
}
