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
