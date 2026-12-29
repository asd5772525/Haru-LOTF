import { type ModuleFn } from './util'

/** 战功 · 征服 */
export const conquest: ModuleFn = ({ tw, tl, streak }) => {
  const filled = Math.max(0, Math.min(5, streak))
  return {
    title: '战功 · 征服',
    value: `${tw} 胜 ${tl} 负`,
    sub: filled >= 5 ? '五连征服达成' : `再赢 ${5 - filled} 把达成五连征服`,
    progress: filled / 5,
    segments: { total: 5, filled }
  }
}
