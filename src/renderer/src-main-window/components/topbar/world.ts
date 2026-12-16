/**
 * 主窗口的两个「世界」与对局阶段轨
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

const ARAM_STEPS = ['大厅', '匹配', '选人', '对局中', '结算']
const TFT_STEPS = ['大厅 · 选阵容', '匹配', '对局中', '结算']

export function worldSteps(world: World): string[] {
  return world === 'tft' ? TFT_STEPS : ARAM_STEPS
}

/**
 * 客户端 gameflow 阶段 → 阶段轨上的位置
 * 云顶没有选人页（ChampSelect 一闪而过），算作「匹配」
 */
export function gameflowStepIndex(phase: string | null | undefined, world: World): number {
  const tft = world === 'tft'
  switch (phase) {
    case 'Matchmaking':
    case 'ReadyCheck':
      return 1
    case 'ChampSelect':
      return tft ? 1 : 2
    case 'GameStart':
    case 'InProgress':
    case 'Reconnect':
      return tft ? 2 : 3
    case 'WaitingForStats':
    case 'PreEndOfGame':
    case 'EndOfGame':
      return tft ? 3 : 4
    default:
      return 0
  }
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
