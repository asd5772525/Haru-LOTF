/**
 * 我的大乱斗英雄池：从英雄联盟客户端的战绩里算出最常玩 / 胜率最高的大乱斗英雄。
 * 纯计算，便于单测。
 */
export interface PoolGame {
  gameId: number
  championId: number
  win: boolean
  mode: string
  /** 开局时间 ms */
  at: number
}

export interface PoolChampion {
  championId: number
  games: number
  wins: number
  winRate: number
  lastAt: number
}

export interface ChampionPool {
  total: number
  mostPlayed: PoolChampion[]
  bestWinRate: PoolChampion[]
  byId: Map<number, PoolChampion>
}

export const POOL_MODES = new Set(['ARAM', 'KIWI'])

/** LCU /lol-match-history 列表里的一局 → 记录（只看自己；不是大乱斗返回 null） */
export function poolGameOf(g: any): PoolGame | null {
  if (!g || !POOL_MODES.has(String(g.gameMode))) return null
  const p = Array.isArray(g.participants) ? g.participants[0] : null
  if (!p || !p.championId) return null
  // 重开 / 提前结束的局不算
  if (typeof g.gameDuration === 'number' && g.gameDuration > 0 && g.gameDuration < 300) return null
  return {
    gameId: Number(g.gameId),
    championId: Number(p.championId),
    win: p.stats?.win === true || p.stats?.win === 'Win',
    mode: String(g.gameMode),
    at: Number(g.gameCreation) || 0
  }
}

export function mergePoolGames(a: PoolGame[], b: PoolGame[], max = 500) {
  const map = new Map<number, PoolGame>()
  for (const g of [...a, ...b]) map.set(g.gameId, g)
  return [...map.values()].sort((x, y) => y.at - x.at).slice(0, max)
}

export function computeChampionPool(
  games: PoolGame[],
  opts: { minGames?: number; top?: number } = {}
): ChampionPool {
  const minGames = opts.minGames ?? 3
  const top = opts.top ?? 8
  const byId = new Map<number, PoolChampion>()
  for (const g of games) {
    let c = byId.get(g.championId)
    if (!c) {
      c = { championId: g.championId, games: 0, wins: 0, winRate: 0, lastAt: 0 }
      byId.set(g.championId, c)
    }
    c.games++
    if (g.win) c.wins++
    c.lastAt = Math.max(c.lastAt, g.at)
  }
  for (const c of byId.values()) c.winRate = c.games ? c.wins / c.games : 0
  const all = [...byId.values()]
  const mostPlayed = [...all]
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate || b.lastAt - a.lastAt)
    .slice(0, top)
  const bestWinRate = all
    .filter((c) => c.games >= minGames)
    .sort((a, b) => b.winRate - a.winRate || b.games - a.games)
    .slice(0, top)
  return { total: games.length, mostPlayed, bestWinRate, byId }
}

/** 选人时这个英雄算不算「我的池」：常玩前列，或够局数且胜率过半 */
export function isPoolChampion(pool: ChampionPool | null, championId: number, minGames = 3) {
  if (!pool) return false
  const c = pool.byId.get(championId)
  if (!c) return false
  if (pool.mostPlayed.some((x) => x.championId === championId) && c.games >= 2) return true
  return c.games >= minGames && c.winRate >= 0.5
}
