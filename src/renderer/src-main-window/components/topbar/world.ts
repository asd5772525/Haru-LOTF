/**
 * 主窗口的两个「世界」：记住上次的世界、启动页、对局时自动切换
 */
export type World = 'aram' | 'tft'

const WORLD_KEY = 'haru-world-v1'

export function lastWorld(): World {
  try {
    return localStorage.getItem(WORLD_KEY) === 'tft' ? 'tft' : 'aram'
  } catch {
    return 'aram'
  }
}

export function rememberWorld(w: World) {
  try {
    localStorage.setItem(WORLD_KEY, w)
  } catch {
    // ignore
  }
}

/** 「我的」下的页面 */
export const ME_ROUTE_NAMES = new Set([
  'player-tabs',
  'tft-history',
  'ongoing-game',
  'toolkit'
])

/** 只读存下来的世界；从没切过世界（新装）时返回 null */
export function savedWorld(raw?: string | null): World | null {
  let v = raw
  if (v === undefined) {
    try {
      v = localStorage.getItem(WORLD_KEY)
    } catch {
      v = null
    }
  }
  return v === 'tft' || v === 'aram' ? v : null
}

/**
 * 打开软件时进哪一页：上次用的世界（云顶 → 阵容 · 全部阵容，大乱斗 → 英雄出装）；
 * 从没用过两个世界时进「我的 › 战绩」。
 */
export function startRoute(world: World | null):
  | { name: 'tft'; params: { section: string } }
  | { name: 'aram' }
  | { name: 'player-tabs' } {
  if (world === 'tft') return { name: 'tft', params: { section: 'lineups' } }
  if (world === 'aram') return { name: 'aram' }
  return { name: 'player-tabs' }
}

/**
 * 对局世界自动切换：进入大乱斗 / 云顶时切过去，并记下切之前在哪；
 * 对局结束（不再有正在玩的模式）且用户还停在自动切过去的页面上，就回到原来的页面。
 * 用户中途自己切走了就不再拉回。
 */
export interface LiveWorldNavState {
  /** 自动切换前所在页面（完整地址） */
  returnTo: string | null
  /** 自动切到的世界 */
  autoWorld: World | null
}

export const emptyLiveWorldNav = (): LiveWorldNavState => ({ returnTo: null, autoWorld: null })

export function liveWorldNav(
  next: World | null,
  prev: World | null | undefined,
  current: { world: World | 'events' | 'hub' | null; fullPath: string },
  st: LiveWorldNavState
): { go: { world: World } | { path: string } | null; state: LiveWorldNavState } {
  if (next && next !== prev) {
    if (current.world === next) return { go: null, state: emptyLiveWorldNav() }
    // 从一个世界直接切到另一个世界时，保留最早的返回地址
    const returnTo = st.autoWorld && current.world === st.autoWorld ? st.returnTo : current.fullPath
    return { go: { world: next }, state: { returnTo, autoWorld: next } }
  }
  if (!next && prev) {
    if (st.autoWorld === prev && current.world === prev && st.returnTo) {
      return { go: { path: st.returnTo }, state: emptyLiveWorldNav() }
    }
    return { go: null, state: emptyLiveWorldNav() }
  }
  return { go: null, state: st }
}

/** 1.6.97：大乱斗从选人阶段起才算「正在玩」（房间 / 匹配中 / 确认框留在指挥台，核心的反馈看得见） */
export const ARAM_LIVE_PHASES: ReadonlySet<string> = new Set([
  'ChampSelect',
  'GameStart',
  'InProgress',
  'Reconnect',
  'WaitingForStats',
  'PreEndOfGame',
  'EndOfGame'
])

/**
 * 1.6.97：现在「正在玩」哪个世界（决定自动跳页）。
 * - 英雄联盟客户端里是大乱斗：选人阶段起才算大乱斗；房间 / 匹配 / 确认框时不算（也不被云顶抢走）
 * - 英雄联盟客户端里是云顶房间：照旧算云顶
 * - 否则云顶独立客户端开着 → 云顶
 */
export function liveWorldOf(i: {
  phase: string | null | undefined
  lcuWorld: World | null
  tftLive: boolean
}): World | null {
  const inFlow = !!i.phase && i.phase !== 'None'
  if (inFlow && i.lcuWorld === 'aram') return ARAM_LIVE_PHASES.has(i.phase!) ? 'aram' : null
  if (inFlow && i.lcuWorld === 'tft') return 'tft'
  return i.tftLive ? 'tft' : null
}

/**
 * 1.6.60：左上角 HARU 图标「回首页」怎么走。
 * - 两个客户端都没连：盖回未连接默认页；停在「我的」「资讯」这类不被盖住的页面时先切到大乱斗，默认页才能盖上去
 * - 任一客户端已连：默认页不会显示，回指挥台（1.6.97，原来去大乱斗，和导航的「首页 = 指挥台」对不上）；
 *   已经在指挥台且没有附加参数就不重复跳
 */
export function brandHomeNav(i: {
  anyConnected: boolean
  routeName: string | null | undefined
  hasQuery: boolean
}): { showDisconnectedHome: boolean; go: { name: 'aram' } | { name: 'hub' } | null } {
  const name = String(i.routeName ?? '')
  if (!i.anyConnected) {
    const covered = name === 'aram' || name === 'tft' || name === 'root'
    return { showDisconnectedHome: true, go: covered ? null : { name: 'aram' } }
  }
  if (name === 'hub' && !i.hasQuery) return { showDisconnectedHome: false, go: null }
  return { showDisconnectedHome: false, go: { name: 'hub' } }
}
