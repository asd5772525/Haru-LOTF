import type { HubRecentGame } from '../../hub'
import { type ModuleFn, clamp01 } from './util'

/** 海克斯能量 · 效率 */
export const efficiency: ModuleFn = ({ games }) => {
  const a = games.slice(0, 10)
  const b = games.slice(10, 20)
  const wr = (g: HubRecentGame[]) => (g.length ? g.filter((x) => x.win).length / g.length : 0)
  const delta = b.length ? Math.round((wr(a) - wr(b)) * 100) : 0
  return {
    title: '海克斯能量 · 效率',
    value: `${delta >= 0 ? '+' : ''}${delta}%`,
    sub: b.length ? '近 10 场胜率对比之前 10 场' : '再多打几场就能对比',
    progress: clamp01(0.5 + delta / 100)
  }
}
