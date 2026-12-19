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
  current: { world: World | 'events' | null; fullPath: string },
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
