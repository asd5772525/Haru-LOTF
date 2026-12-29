import { type ModuleFn, clamp01 } from './util'

/** 元素 · 共鸣 */
export const elements: ModuleFn = ({ games, kda }) => {
  const g = games.slice(0, 10)
  const avgDmg = g.length ? g.reduce((s, x) => s + x.damage, 0) / g.length : 0
  const avgK = g.length ? g.reduce((s, x) => s + x.kills, 0) / g.length : 0
  const short = g.length ? g.filter((x) => x.duration < 18 * 60).length / g.length : 0
  const k = kda(g)
  const items = [
    { label: '稳', value: k.toFixed(1), p: clamp01(k / 6) },
    { label: '猛', value: `${Math.round(avgDmg / 1000)}k`, p: clamp01(avgDmg / 40000) },
    { label: '迅', value: `${Math.round(short * 100)}%`, p: short },
    { label: '韧', value: avgK.toFixed(1), p: clamp01(avgK / 12) }
  ]
  const best = [...items].sort((a, b) => (b.p ?? 0) - (a.p ?? 0))[0]
  return {
    title: '元素 · 共鸣',
    value: best.label,
    sub: g.length ? `最近的打法偏「${best.label}」` : '再打几场看看你的元素',
    progress: best.p ?? 0,
    items
  }
}
