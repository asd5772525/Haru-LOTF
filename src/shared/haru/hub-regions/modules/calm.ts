import { type ModuleFn, clamp01 } from './util'

/** 心境 · 平衡 */
export const calm: ModuleFn = ({ streak }) => {
  const p = clamp01(0.5 + streak * 0.1)
  const word = streak >= 3 ? '平和' : streak <= -2 ? '波动' : '安定'
  const tip =
    streak <= -2
      ? `${-streak} 连败，歇一会儿再来`
      : streak >= 3
        ? `${streak} 连胜，适合打一把排位`
        : '心境安定'
  return { title: '心境 · 平衡', value: word, sub: tip, progress: p }
}
