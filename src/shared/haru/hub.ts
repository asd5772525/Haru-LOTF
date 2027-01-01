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
      pentaKills?: number
      quadraKills?: number
      tripleKills?: number
      largestMultiKill?: number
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
  /** 1.6.69：对局时长（秒）与多杀，城邦专属模块用 */
  duration: number
  multiKill: number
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
      at: g.gameCreation ?? 0,
      duration: g.gameDuration ?? 0,
      multiKill: Math.max(
        me.stats?.largestMultiKill ?? 0,
        (me.stats?.pentaKills ?? 0) > 0
          ? 5
          : (me.stats?.quadraKills ?? 0) > 0
            ? 4
            : (me.stats?.tripleKills ?? 0) > 0
              ? 3
              : 0
      )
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

/**
 * 1.6.71：客户端只接受手动切换「在线 / 离开」；请勿打扰、手机在线、隐身由客户端自己控制，
 * 手动设置会被立刻改回，所以菜单里只给这两个（显示当前状态仍用上面的完整表）。
 */
export const HUB_AVAILABILITY_SELECTABLE = HUB_AVAILABILITY.filter(
  (a) => a.value === 'chat' || a.value === 'away'
)

export function availabilityLabel(v: string | null | undefined) {
  return (
    HUB_AVAILABILITY.find((a) => a.value === v) ?? (v === 'online' ? HUB_AVAILABILITY[0] : null)
  )
}

/** 快速开房的预设：按队列名字在客户端的队列表里找（不同大区 / 版本 ID 会变，名字稳定） */
/**
 * 快速开房预设（按国服队列名匹配，兼容队列 ID 变动）。
 * 1.6.68：改成 6 个常用模式 + 单独的「自定义」，每个模式配一个城邦徽记（region 是资源文件名 region-*.png）。
 */
export const QUICK_QUEUE_PRESETS: {
  key: string
  label: string
  short: string
  region: string
  match: RegExp
  fallbackIds: number[]
}[] = [
  {
    key: 'kiwi',
    label: '海克斯大乱斗',
    short: '海克斯',
    region: 'piltoverzaun',
    match: /海克斯大乱斗/,
    fallbackIds: [2400]
  },
  {
    key: 'aram',
    label: '极地大乱斗',
    short: '极地',
    region: 'freljord',
    match: /^极地大乱斗$/,
    fallbackIds: [450]
  },
  {
    key: 'normal',
    label: '匹配模式',
    short: '匹配',
    region: 'demacia',
    match: /快速|^(匹配模式|自选模式|征召模式)/,
    fallbackIds: [490, 430, 400]
  },
  {
    key: 'solo',
    label: '单双排位',
    short: '单双',
    region: 'noxus',
    match: /单.?双|单人/,
    fallbackIds: [420]
  },
  {
    key: 'flex',
    label: '灵活排位',
    short: '灵活',
    region: 'ionia',
    match: /灵活/,
    fallbackIds: [440]
  },
  {
    key: 'tft',
    label: '云顶之弈',
    short: '云顶',
    region: 'bandlecity',
    match: /^云顶之弈$|云顶之弈.?[(（]?(匹配|普通|标准)/,
    fallbackIds: [1090]
  }
]

/** 「自定义」不是队列，单独建自定义房间 */
export const QUICK_CUSTOM = {
  key: 'custom',
  label: '自定义房间',
  short: '自定义',
  region: 'runeterra'
} as const

export function quickQueues(
  queues: { id: number; name: string }[] | null | undefined,
  eligibleIds: Set<number> | null
): { key: string; label: string; short: string; region: string; queueId: number }[] {
  const list = queues ?? []
  const ok = (id: number) => eligibleIds === null || eligibleIds.has(id)
  const out: { key: string; label: string; short: string; region: string; queueId: number }[] = []
  for (const p of QUICK_QUEUE_PRESETS) {
    const byName = list
      .filter((q) => p.match.test(q.name ?? '') && ok(q.id))
      .sort((a, b) => a.id - b.id)[0]
    const id = byName?.id ?? p.fallbackIds.find((i) => list.some((q) => q.id === i) && ok(i))
    if (id !== undefined)
      out.push({ key: p.key, label: p.label, short: p.short, region: p.region, queueId: id })
  }
  return out
}

/** 1.6.67：31234 → 31.2k */
export function shortNumber(n: number) {
  if (!Number.isFinite(n) || n <= 0) return '-'
  return n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n))
}

// ===== 1.6.68：我的皮肤 / 快速开房城邦徽记 =====

export interface HubSkinLike {
  id: number
  name: string
  isBase?: boolean
  ownership?: { owned?: boolean } | null
  /** 1.6.98：这款皮肤的炫彩（选人时选了炫彩，selectedSkinId 是炫彩 id） */
  chromas?: { id: number }[] | null
}

/** 1.6.98：选中的是炫彩时换成它所属的皮肤 id（展示皮肤本身的原画，不显示炫彩） */
export function baseSkinIdOf(
  skins: HubSkinLike[] | null | undefined,
  id: number | null | undefined
): number | null {
  if (!id) return null
  for (const s of skins ?? []) {
    if (s.id === id) return id
    if (s.chromas?.some((c) => c?.id === id)) return s.id
  }
  return id
}

/**
 * 从某英雄的皮肤列表里挑出要展示的「我的皮肤」：
 * 只要已拥有的；正在用的排第一，其余按皮肤编号倒序（新皮肤靠前），经典皮肤放最后。
 */
export function pickOwnedSkins<T extends HubSkinLike>(
  skins: T[] | null | undefined,
  equippedId: number | null | undefined,
  n = 3
) {
  const owned = (skins ?? []).filter((s) => s?.ownership?.owned)
  equippedId = baseSkinIdOf(skins, equippedId)
  const sorted = [...owned].sort((a, b) => {
    if (a.id === equippedId) return -1
    if (b.id === equippedId) return 1
    if (!!a.isBase !== !!b.isBase) return a.isBase ? 1 : -1
    return b.id - a.id
  })
  return { total: owned.length, list: sorted.slice(0, n) }
}

// ===== 1.6.71：按客户端实际开放的队列选「快速开始」的模式 =====

export interface HubGameQueueLike {
  id: number
  name?: string
  type?: string
  gameMode?: string
  mapId?: number
  queueAvailability?: string
  isCustom?: boolean
  category?: string
  isRanked?: boolean
}

/**
 * 1.6.71：之前按名字在游戏数据（含历史队列）里找、取最小的编号，常常选中已经下线的老队列
 * （例如老版极地大乱斗 65、老单双 4），创建房间就会失败，只有海克斯大乱斗只有一个编号所以正常。
 * 现在只看 /lol-game-queues/v1/queues 里 queueAvailability = Available 的队列，按队列类型匹配，
 * 再按官方当前编号优先。
 */
const PRESET_TEST: Record<string, (q: HubGameQueueLike) => boolean> = {
  kiwi: (q) => q.gameMode === 'KIWI' || /海克斯大乱斗/.test(q.name ?? ''),
  aram: (q) => q.gameMode === 'ARAM' && q.mapId === 12 && !/海克斯/.test(q.name ?? ''),
  normal: (q) =>
    q.mapId === 11 &&
    (q.gameMode === 'CLASSIC' || q.gameMode === 'SWIFTPLAY') &&
    !q.isRanked &&
    !/TUTORIAL|BOT|RANKED/i.test(q.type ?? ''),
  solo: (q) => q.type === 'RANKED_SOLO_5x5',
  flex: (q) => q.type === 'RANKED_FLEX_SR',
  // 1.6.73：云顶新模式（双人、狂暴、限时模式）也算，普通云顶优先
  tft: (q) => q.gameMode === 'TFT' && !/TUTORIAL/i.test(q.type ?? '')
}

export function quickQueuesFromGameQueues(
  queues: HubGameQueueLike[] | null | undefined,
  eligibleIds: Set<number> | null
) {
  const ok = (id: number) => eligibleIds === null || eligibleIds.has(id)
  const open = (queues ?? []).filter(
    (q) =>
      q &&
      q.queueAvailability === 'Available' &&
      !q.isCustom &&
      q.category !== 'VersusAi' &&
      q.category !== 'Custom' &&
      ok(q.id)
  )
  const out: {
    key: string
    label: string
    short: string
    region: string
    queueId: number
    candidates: number[]
  }[] = []
  for (const p of QUICK_QUEUE_PRESETS) {
    const test = PRESET_TEST[p.key]
    if (!test) continue
    const cands = open.filter(test)
    if (!cands.length) continue
    const rank = (q: HubGameQueueLike) => {
      const i = p.fallbackIds.indexOf(q.id)
      const byName = p.match.test(q.name ?? '') ? 0 : 1
      return [i < 0 ? 99 : i, byName, -q.id]
    }
    cands.sort((a, b) => {
      const ra = rank(a)
      const rb = rank(b)
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2]
    })
    out.push({
      key: p.key,
      label: p.label,
      short: p.short,
      region: p.region,
      queueId: cands[0].id,
      // 1.6.73：第一个建不了时依次试后面的（云顶新模式常有多个同类队列）
      candidates: cands.map((q) => q.id)
    })
  }
  return out
}
