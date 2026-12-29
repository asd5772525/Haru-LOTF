import { type ModuleFn } from './util'

/** 进化 · 吞噬 */
export const evolve: ModuleFn = ({ games }) => {
  const last4 = games.slice(0, 4).filter((g) => g.win).length
  return {
    title: '进化 · 吞噬',
    value: `${last4} / 4`,
    sub: last4 >= 4 ? '进化完成' : `再赢 ${4 - last4} 场完成进化`,
    progress: last4 / 4,
    segments: { total: 4, filled: last4 }
  }
}
