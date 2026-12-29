import { type ModuleFn, clamp01 } from './util'

/** 赏金 · 金币 */
export const bounty: ModuleFn = ({ games, now }) => {
  const week = games.filter((g) => now - g.at < 7 * 86400000)
  const coins = week.reduce((s, g) => s + (g.win ? 100 : 20) + g.kills * 10, 0)
  return {
    title: '赏金 · 金币',
    value: coins.toLocaleString('en-US'),
    sub: `本周 ${week.length} 场的赏金`,
    progress: clamp01(coins / 3000)
  }
}
