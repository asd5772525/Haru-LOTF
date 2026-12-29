import type { HubRecentGame, HubRecord } from '../../hub'
import type { ModuleView } from '../types'

/** 模块计算的输入：近期战绩 + 今天的几项常用统计 */
export interface ModuleCtx {
  record: HubRecord
  games: HubRecentGame[]
  today: HubRecentGame[]
  /** 今天胜 / 负 */
  tw: number
  tl: number
  wins: number
  streak: number
  now: number
  kda: (g: HubRecentGame[]) => number
}

export type ModuleFn = (ctx: ModuleCtx) => ModuleView

export const sameDay = (a: number, b: number) => {
  const x = new Date(a)
  const y = new Date(b)
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  )
}

export const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)
export const mins = (sec: number) => Math.round(sec / 60)

export function moduleCtx(record: HubRecord, now: number): ModuleCtx {
  const games = record.games
  const today = games.filter((g) => sameDay(g.at, now))
  const tw = today.filter((g) => g.win).length
  return {
    record,
    games,
    today,
    tw,
    tl: today.length - tw,
    wins: record.wins,
    streak: record.streak,
    now,
    kda: (g) => {
      const d = g.reduce((s, x) => s + x.deaths, 0)
      return g.reduce((s, x) => s + x.kills + x.assists, 0) / Math.max(1, d)
    }
  }
}
