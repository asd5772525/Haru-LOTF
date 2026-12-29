import { type ModuleFn, clamp01 } from './util'

/** 荣誉 · 勋章 */
export const honor: ModuleFn = ({ games }) => {
  const penta = games.filter((g) => g.multiKill >= 5).length
  const quadra = games.filter((g) => g.multiKill === 4).length
  const legend = games.filter((g) => g.kills + g.assists >= 20 && g.deaths <= 3).length
  return {
    title: '荣誉 · 勋章',
    value: `${penta + quadra + legend} 枚`,
    sub: '近 20 场获得',
    progress: clamp01((penta + quadra + legend) / 6),
    items: [
      { label: '五杀', value: String(penta) },
      { label: '四杀', value: String(quadra) },
      { label: '统治', value: String(legend) }
    ]
  }
}
