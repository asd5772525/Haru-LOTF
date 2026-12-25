/**
 * 云顶之弈商店概率（各等级卡池概率）+ 升级提示（纯计算，可单测）
 *
 * 默认数值为 Set 19（19.1 / 19.2 补丁，2026-12 核对过）公开资料；运行时可被仓库 config/tft-tables.json 覆盖（见 tables.ts）。1.6.46：追三计算随「工具资料」页一起删掉，
 * 这里只留置顶小窗「升级提示」用的静态资料。
 */
import { MAX_LEVEL, XP_TO_NEXT } from './economy'

/** 等级 1..11 → [1费,2费,3费,4费,5费] 百分比 */
export const DEFAULT_SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
  1: [100, 0, 0, 0, 0],
  2: [100, 0, 0, 0, 0],
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0],
  7: [16, 30, 43, 10, 1],
  8: [15, 20, 32, 30, 3],
  9: [10, 17, 25, 33, 15],
  10: [5, 10, 20, 40, 25],
  11: [1, 2, 12, 50, 35]
}

export interface LevelHint {
  level: number
  /** [1费..5费] 百分比 */
  odds: [number, number, number, number, number]
  /** 升到下一级还要多少经验（满级 null） */
  xpToNext: number | null
  /** 还要买几次经验（4 经验 / 次） */
  buysToNext: number | null
}

/** 可覆盖的数值表（结构同 config/tft-tables.json 里的 shopOdds / xpToNext） */
export interface LevelHintTables {
  shopOdds?: Record<string, [number, number, number, number, number]>
  xpToNext?: Record<string, number>
}

/** 某个等级的卡池概率 + 升级所需经验；tables 缺某一级时退回内置数值 */
export function levelHint(level: number, currentXp = 0, tables?: LevelHintTables | null): LevelHint {
  const lv = Math.min(Math.max(Math.round(level) || 1, 1), MAX_LEVEL)
  const odds = tables?.shopOdds?.[lv] ?? DEFAULT_SHOP_ODDS[lv] ?? DEFAULT_SHOP_ODDS[1]
  const need = lv >= MAX_LEVEL ? undefined : (tables?.xpToNext?.[lv] ?? XP_TO_NEXT[lv])
  const xpToNext = need === undefined ? null : Math.max(need - Math.max(currentXp, 0), 0)
  return { level: lv, odds, xpToNext, buysToNext: xpToNext === null ? null : Math.ceil(xpToNext / 4) }
}
