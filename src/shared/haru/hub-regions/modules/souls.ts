import { type ModuleFn, clamp01 } from './util'

/** 灵魂 · 收割 */
export const souls: ModuleFn = ({ games }) => {
  const k = games.reduce((s, g) => s + g.kills, 0)
  const a = games.reduce((s, g) => s + g.assists, 0)
  return {
    title: '灵魂 · 收割',
    value: `${k}`,
    sub: `近 ${games.length} 场击杀 ${k} · 助攻 ${a}`,
    progress: clamp01(k / 150)
  }
}
