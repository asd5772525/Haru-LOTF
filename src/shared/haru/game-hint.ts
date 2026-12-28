/**
 * 1.6.65：对局内提示（阵亡时才出现的小卡片）。
 *
 * 只用官方 Live Client Data API（https://127.0.0.1:2999/liveclientdata/allgamedata）里公开给所有人的数据：
 * 自己的金币、全部玩家的装备 / 等级 / KDA、公开事件（击杀、多杀、龙、男爵、一血）。
 * 不读游戏内存，不推算敌方技能冷却。
 */

export interface LivePlayerLike {
  riotId?: string
  riotIdGameName?: string
  summonerName?: string
  championName?: string
  team?: 'ORDER' | 'CHAOS' | string
  isDead?: boolean
  respawnTimer?: number
  level?: number
  items?: { itemID: number }[]
  scores?: { kills?: number; deaths?: number; assists?: number }
}

export interface LiveEventLike {
  EventID?: number
  EventName: string
  EventTime: number
  KillerName?: string
  VictimName?: string
  DragonType?: string
  KillStreak?: number
  Acer?: string
  AcingTeam?: string
  Stolen?: string
}

export interface AllGameDataLike {
  activePlayer?: {
    riotId?: string
    riotIdGameName?: string
    summonerName?: string
    currentGold?: number
  }
  allPlayers?: LivePlayerLike[]
  events?: { Events?: LiveEventLike[] }
  gameData?: { gameTime?: number; gameMode?: string }
}

export interface GameHint {
  dead: boolean
  respawnIn: number
  /** 1.6.76：自己身上的装备 id（出装提示里标出已买的） */
  myItems?: number[]
  /** 1.6.76：对局时间（秒） */
  gameTime?: number
  /** 1.6.75：剩余复活时间（毫秒，未取整） */
  respawnMs?: number
  /** 1.6.75：预计复活的本机时间戳（主进程拿到数据时算），卡片按它本地倒计时 */
  respawnAt?: number
  gold: number
  /** 双方人头 */
  score: { ally: number; enemy: number }
  /** 对面最需要注意的人（人头多、死得少） */
  threat: { champion: string; kills: number; deaths: number; assists: number } | null
  /** 对面带重伤效果的装备件数 */
  enemyAntiHeal: number
  /** 最近 90 秒内的大事（龙 / 男爵 / 团灭 / 多杀），最多一条 */
  event: string | null
}

/**
 * 带重伤效果的装备（2025-2026 赛季常见 ID；新赛季改 ID 时这里补上即可，认不出只是少算，不影响其它提示）
 * 3123 死刑宣告 · 3033 凡性的提醒 · 3076 棘刺背心 · 3075 荆棘之甲 · 3165 莫雷洛秘典 · 3916 湮灭宝珠
 * 6609 炼金朋克链锯剑 · 3011 炼金科技净化器
 */
export const ANTI_HEAL_ITEM_IDS = new Set([3123, 3033, 3076, 3075, 3165, 3916, 6609, 3011])

const nameOf = (
  p: { riotId?: string; riotIdGameName?: string; summonerName?: string } | undefined
) => (p?.riotId || p?.riotIdGameName || p?.summonerName || '').trim()

const sameName = (a: string, b: string) => {
  if (!a || !b) return false
  if (a === b) return true
  // riotId 带 #tag，事件里有时只有游戏名
  return a.split('#')[0] === b.split('#')[0]
}

const DRAGON_TEXT: Record<string, string> = {
  Fire: '火龙',
  Water: '水龙',
  Earth: '土龙',
  Air: '风龙',
  Hextech: '海克斯龙',
  Chemtech: '炼金龙',
  Elder: '远古龙'
}

const MULTI_TEXT: Record<number, string> = { 3: '三杀', 4: '四杀', 5: '五杀' }

function describeEvent(
  e: LiveEventLike,
  isAlly: (name: string) => boolean,
  champOf: (name: string) => string,
  myTeam: string
): string | null {
  const side = (name?: string) => (name ? (isAlly(name) ? '我方' : '对面') : '')
  switch (e.EventName) {
    case 'DragonKill': {
      const d = DRAGON_TEXT[e.DragonType ?? ''] ?? '小龙'
      return `${side(e.KillerName)}拿下${d}${e.Stolen === 'True' ? '（抢的）' : ''}`
    }
    case 'BaronKill':
      return `${side(e.KillerName)}拿下大龙${e.Stolen === 'True' ? '（抢的）' : ''}`
    case 'HeraldKill':
      return `${side(e.KillerName)}拿下峡谷先锋`
    case 'Ace':
      return e.AcingTeam ? (e.AcingTeam === myTeam ? '我方打出团灭' : '我方被团灭') : null
    case 'Multikill': {
      const t = MULTI_TEXT[e.KillStreak ?? 0]
      if (!t || !e.KillerName) return null
      return `${side(e.KillerName)}${champOf(e.KillerName) || e.KillerName} ${t}`
    }
    case 'InhibKilled':
      return `${side(e.KillerName)}推掉了水晶`
    default:
      return null
  }
}

export function buildGameHint(
  data: AllGameDataLike | null | undefined,
  eventWindowSec = 90
): GameHint | null {
  const players = data?.allPlayers ?? []
  if (!data || !players.length) return null
  const meName = nameOf(data.activePlayer)
  const me = players.find((p) => sameName(nameOf(p), meName))
  const myTeam = me?.team ?? 'ORDER'
  const allies = players.filter((p) => p.team === myTeam)
  const enemies = players.filter((p) => p.team !== myTeam)
  const kills = (ps: LivePlayerLike[]) => ps.reduce((s, p) => s + (p.scores?.kills ?? 0), 0)

  let threat: GameHint['threat'] = null
  let best = -Infinity
  for (const p of enemies) {
    const k = p.scores?.kills ?? 0
    const d = p.scores?.deaths ?? 0
    const a = p.scores?.assists ?? 0
    const v = k * 2 + a * 0.5 - d * 1.5
    if (k >= 3 && v > best) {
      best = v
      threat = { champion: p.championName ?? '', kills: k, deaths: d, assists: a }
    }
  }

  const enemyAntiHeal = enemies.reduce(
    (s, p) => s + (p.items ?? []).filter((i) => ANTI_HEAL_ITEM_IDS.has(i.itemID)).length,
    0
  )

  const allyNames = allies.map(nameOf)
  const isAlly = (n: string) => allyNames.some((x) => sameName(x, n))
  const champOf = (n: string) => players.find((p) => sameName(nameOf(p), n))?.championName ?? ''
  const now = data.gameData?.gameTime ?? 0
  let event: string | null = null
  const events = data.events?.Events ?? []
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    if (now - e.EventTime > eventWindowSec) break
    const text = describeEvent(e, isAlly, champOf, myTeam)
    if (text) {
      event = text
      break
    }
  }

  return {
    dead: !!me?.isDead,
    respawnIn: Math.max(0, Math.ceil(me?.respawnTimer ?? 0)),
    respawnMs: Math.max(0, (me?.respawnTimer ?? 0) * 1000),
    myItems: (me?.items ?? []).map((i) => i.itemID).filter((id) => id > 0),
    gameTime: data.gameData?.gameTime ?? 0,
    gold: Math.floor(data.activePlayer?.currentGold ?? 0),
    score: { ally: kills(allies), enemy: kills(enemies) },
    threat,
    enemyAntiHeal,
    event
  }
}

/** 预览用的示例数据（设置里「预览」按钮） */
export const GAME_HINT_PREVIEW: GameHint = {
  dead: true,
  respawnIn: 14,
  gold: 1450,
  score: { ally: 18, enemy: 21 },
  threat: { champion: '亚索', kills: 8, deaths: 1, assists: 3 },
  enemyAntiHeal: 2,
  event: '对面拿下大龙'
}

/** 1.6.77：选人时导入的一套出装 */
export interface HintPlanOption {
  /** 标签：A / B / C，非主流的那套是「邪修」 */
  tag: string
  /** 流派名（例：法强流 / 国服大乱斗） */
  label: string
  /** 和第一套（主流派）类型不同的套路 */
  offMeta?: boolean
  /** icon 为可直接显示的图标地址（akari://league-client/...） */
  items: { id: number; name: string; icon?: string }[]
}

/** 1.6.76：选人时导入的出装，对局里卡片上提示；1.6.77：最多 3 套 */
export interface HintItemPlan {
  championId: number
  plans: HintPlanOption[]
}

/** 开局在泉水的这段时间（秒）显示出装卡片，之后只在阵亡时显示 */
export const OPENING_PLAN_SECONDS = 75

/**
 * 出装提示：每套按顺序标出已买的；当前套 = 已买件数最多的那套（一样多取靠前的）。
 * 只按 id 精确匹配，认不出就当没买。
 */
export function planProgress(plan: HintItemPlan | null | undefined, owned: number[] | undefined) {
  const list = (plan?.plans ?? []).filter((p) => p.items.length)
  if (!list.length) return null
  const have = new Set(owned ?? [])
  const options = list.map((p) => {
    const items = p.items.map((it) => ({ ...it, owned: have.has(it.id) }))
    return {
      tag: p.tag,
      label: p.label,
      offMeta: !!p.offMeta,
      items,
      ownedCount: items.filter((i) => i.owned).length,
      next: items.find((i) => !i.owned) ?? null
    }
  })
  let active = 0
  options.forEach((o, i) => {
    if (o.ownedCount > options[active].ownedCount) active = i
  })
  return { options, active, ...options[active] }
}

/** 1.6.77：几套出装的标签（第二套起和第一套类型不同的叫「邪修」） */
export function planTags(kinds: (string | undefined)[]): { tag: string; offMeta: boolean }[] {
  const main = kinds[0]
  let n = 0
  return kinds.map((k, i) => {
    const offMeta = i > 0 && !!k && !!main && k !== main
    if (offMeta) return { tag: '邪修', offMeta }
    return { tag: String.fromCharCode(65 + n++), offMeta }
  })
}
