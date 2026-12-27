/**
 * 1.6.65：指挥台（首页）用到的纯函数。界面在 views/hub/Hub.vue。
 */

interface HubGameLike {
  gameId: number
  gameMode?: string
  gameDuration?: number
  gameCreation?: number
  participantIdentities?: { participantId: number; player?: { puuid?: string } }[]
  participants?: {
    participantId: number
    championId: number
    stats?: {
      win?: boolean
      kills?: number
      deaths?: number
      assists?: number
      totalDamageDealtToChampions?: number
    }
  }[]
}

export interface HubRecentGame {
  gameId: number
  win: boolean
  championId: number
  mode: string
  kills: number
  deaths: number
  assists: number
  /** 1.6.67：对英雄伤害 */
  damage: number
  at: number
}

export interface HubRecord {
  games: HubRecentGame[]
  wins: number
  total: number
  /** (K+A)/max(1,D)，保留 1 位 */
  kda: number
  /** 当前连胜（正）/ 连败（负） */
  streak: number
  /** 用得最多的英雄 */
  topChampion: { id: number; games: number; wins: number } | null
  /** 1.6.67：场均对英雄伤害（取整） */
  avgDamage: number
}

/** 本地战绩 → 最近 N 局摘要（新的在前；重开局 / 5 分钟内结束的不算） */
export function summarizeRecentGames(
  games: HubGameLike[] | null | undefined,
  puuid: string | null | undefined,
  n = 20
): HubRecord {
  const seen = new Set<number>()
  const list: HubRecentGame[] = []
  const sorted = [...(games ?? [])].sort((a, b) => (b.gameCreation ?? 0) - (a.gameCreation ?? 0))
  for (const g of sorted) {
    if (!g || seen.has(g.gameId) || (g.gameDuration ?? 0) < 300) continue
    seen.add(g.gameId)
    const pid = puuid
      ? g.participantIdentities?.find((p) => p.player?.puuid === puuid)?.participantId
      : undefined
    const me =
      (pid !== undefined ? g.participants?.find((p) => p.participantId === pid) : undefined) ??
      (g.participants?.length === 1 ? g.participants[0] : undefined)
    if (!me || !(me.championId > 0)) continue
    list.push({
      gameId: g.gameId,
      win: !!me.stats?.win,
      championId: me.championId,
      mode: g.gameMode ?? '',
      kills: me.stats?.kills ?? 0,
      deaths: me.stats?.deaths ?? 0,
      assists: me.stats?.assists ?? 0,
      damage: me.stats?.totalDamageDealtToChampions ?? 0,
      at: g.gameCreation ?? 0
    })
    if (list.length >= n) break
  }
  const wins = list.filter((g) => g.win).length
  const k = list.reduce((s, g) => s + g.kills + g.assists, 0)
  const d = list.reduce((s, g) => s + g.deaths, 0)
  let streak = 0
  for (const g of list) {
    if (streak === 0) streak = g.win ? 1 : -1
    else if (g.win && streak > 0) streak++
    else if (!g.win && streak < 0) streak--
    else break
  }
  const byChamp = new Map<number, { id: number; games: number; wins: number }>()
  for (const g of list) {
    const r = byChamp.get(g.championId) ?? { id: g.championId, games: 0, wins: 0 }
    r.games++
    if (g.win) r.wins++
    byChamp.set(g.championId, r)
  }
  const topChampion =
    [...byChamp.values()].sort((a, b) => b.games - a.games || b.wins - a.wins)[0] ?? null
  return {
    games: list,
    wins,
    total: list.length,
    kda: list.length ? Math.round((k / Math.max(1, d)) * 10) / 10 : 0,
    streak,
    topChampion,
    avgDamage: list.length ? Math.round(list.reduce((t, g) => t + g.damage, 0) / list.length) : 0
  }
}

const MODE_LABEL: Record<string, string> = {
  ARAM: '大乱斗',
  KIWI: '海克斯大乱斗',
  CLASSIC: '召唤师峡谷',
  CHERRY: '斗魂竞技场',
  URF: '无限火力',
  ONEFORALL: '克隆大作战',
  NEXUSBLITZ: '极限闪击',
  STRAWBERRY: '无尽狂潮',
  TFT: '云顶之弈'
}

export function modeLabel(mode: string) {
  return MODE_LABEL[mode] ?? mode
}

/** 好友状态：游戏中 > 选人 / 排队 > 在线 > 离开；离线不显示 */
export interface HubFriendLike {
  puuid: string
  gameName: string
  availability: string
  lol?: { gameStatus?: string; gameQueueType?: string } | null
}

export function friendStatusText(f: HubFriendLike): { text: string; rank: number } | null {
  if (f.availability === 'offline' || f.availability === 'mobile') return null
  const gs = f.lol?.gameStatus ?? ''
  if (gs === 'inGame') return { text: '游戏中', rank: 4 }
  if (gs === 'championSelect') return { text: '选人中', rank: 3 }
  if (gs === 'inQueue') return { text: '排队中', rank: 3 }
  if (f.availability === 'away') return { text: '离开', rank: 1 }
  return { text: '在线', rank: 2 }
}

export function onlineFriends<T extends HubFriendLike>(friends: T[] | null | undefined, n = 6) {
  return (friends ?? [])
    .map((f) => ({ f, s: friendStatusText(f) }))
    .filter((x): x is { f: T; s: { text: string; rank: number } } => x.s !== null)
    .sort((a, b) => b.s.rank - a.s.rank || a.f.gameName.localeCompare(b.f.gameName))
    .slice(0, n)
    .map(({ f, s }) => ({ ...f, statusText: s.text }))
}

// ===== 1.6.66：在线状态 / 快速开房 =====

export const HUB_AVAILABILITY: {
  value: 'chat' | 'away' | 'dnd' | 'mobile' | 'offline'
  label: string
  tone: string
}[] = [
  { value: 'chat', label: '在线', tone: 'ok' },
  { value: 'away', label: '离开', tone: 'warn' },
  { value: 'dnd', label: '请勿打扰', tone: 'bad' },
  { value: 'mobile', label: '手机在线', tone: 'dim' },
  { value: 'offline', label: '隐身', tone: 'off' }
]

export function availabilityLabel(v: string | null | undefined) {
  return (
    HUB_AVAILABILITY.find((a) => a.value === v) ?? (v === 'online' ? HUB_AVAILABILITY[0] : null)
  )
}

/** 快速开房的预设：按队列名字在客户端的队列表里找（不同大区 / 版本 ID 会变，名字稳定） */
export const QUICK_QUEUE_PRESETS: {
  key: string
  label: string
  match: RegExp
  fallbackIds: number[]
}[] = [
  { key: 'kiwi', label: '海克斯大乱斗', match: /海克斯大乱斗/, fallbackIds: [2400] },
  { key: 'aram', label: '极地大乱斗', match: /^极地大乱斗$/, fallbackIds: [450] },
  { key: 'quick', label: '快速匹配', match: /快速/, fallbackIds: [490] },
  { key: 'normal', label: '匹配', match: /^(匹配模式|自选模式|征召模式)/, fallbackIds: [430, 400] },
  { key: 'solo', label: '单双排', match: /单.?双|单人/, fallbackIds: [420] },
  { key: 'flex', label: '灵活排位', match: /灵活/, fallbackIds: [440] },
  { key: 'arena', label: '斗魂竞技场', match: /斗魂/, fallbackIds: [1700] }
]

export function quickQueues(
  queues: { id: number; name: string }[] | null | undefined,
  eligibleIds: Set<number> | null
): { key: string; label: string; queueId: number }[] {
  const list = queues ?? []
  const ok = (id: number) => eligibleIds === null || eligibleIds.has(id)
  const out: { key: string; label: string; queueId: number }[] = []
  for (const p of QUICK_QUEUE_PRESETS) {
    const byName = list
      .filter((q) => p.match.test(q.name ?? '') && ok(q.id))
      .sort((a, b) => a.id - b.id)[0]
    const id = byName?.id ?? p.fallbackIds.find((i) => list.some((q) => q.id === i) && ok(i))
    if (id !== undefined) out.push({ key: p.key, label: p.label, queueId: id })
  }
  return out
}

/** 1.6.67：31234 → 31.2k */
export function shortNumber(n: number) {
  if (!Number.isFinite(n) || n <= 0) return '-'
  return n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n))
}
