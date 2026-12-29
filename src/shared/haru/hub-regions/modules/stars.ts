import { type ModuleFn } from './util'

/** 星辰 · 进阶 */
export const stars: ModuleFn = ({ wins }) => {
  const lit = wins % 5
  return {
    title: '星辰 · 进阶',
    value: `${lit} / 5`,
    sub: `再赢 ${5 - lit} 场点亮星座`,
    progress: lit / 5,
    segments: { total: 5, filled: lit }
  }
}
