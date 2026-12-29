/**
 * 1.6.80：对局内提示窗口的轮询节奏（纯函数，可测）。
 *
 * - 只在「对局进行中（游戏进程在跑）」且提示功能开着（总开关 + 任意一项内容）时轮询；
 *   对局结束（离开 InProgress）立即停，下一局进入 InProgress 再开
 * - 阵亡期间 1 秒一次（倒计时要准），活着时 3 秒一次（只为发现阵亡）；
 *   快复活时按剩余时间排下一次，复活后卡片立刻收起
 */

export const HINT_POLL_DEAD_MS = 1000
export const HINT_POLL_ALIVE_MS = 3000

export interface HintPollSettingsLike {
  enabled: boolean
  showThreat: boolean
  showAntiHeal: boolean
  showEvent: boolean
  showItems: boolean
}

/** 提示功能是否真的开着：总开关 + 至少一项内容（威胁 / 重伤 / 战况 / 出装） */
export function hintFeatureEnabled(s: HintPollSettingsLike): boolean {
  return !!s.enabled && !!(s.showThreat || s.showAntiHeal || s.showEvent || s.showItems)
}

/**
 * 游戏进程是否在跑：客户端 gameflow 为 InProgress（Reconnect = 游戏进程已退出，不轮询）。
 * 本地接口（127.0.0.1:2999）只在游戏进程里存在，所以别的阶段轮询只会白白报错。
 */
export function gameProcessLikelyRunning(phase: string | null | undefined): boolean {
  return phase === 'InProgress'
}

export function shouldPollGameHint(s: HintPollSettingsLike, phase: string | null | undefined) {
  return hintFeatureEnabled(s) && gameProcessLikelyRunning(phase)
}

/**
 * 复活时间点：以发请求和收到回复的中点为准（接口返回的是那一刻的剩余时间），
 * 同一次阵亡里偏差不到 150ms 就沿用上一次的时间点，避免数字来回跳。
 */
export function respawnTimePoint(opts: {
  /** 发请求 / 收到回复的时间 */
  sentAt: number
  receivedAt: number
  /** 剩余毫秒（有就用），否则用剩余秒数 */
  respawnMs?: number | null
  respawnIn: number
  /** 上一次算出的时间点 */
  prev?: number | null
}): number {
  const left = opts.respawnMs ?? opts.respawnIn * 1000
  const at = Math.round((opts.sentAt + opts.receivedAt) / 2 + left)
  const prev = opts.prev
  return prev && Math.abs(prev - at) < 150 ? prev : at
}

/** 阵亡时下一次轮询：快复活（不到 1 个周期）时按剩余时间 + 60ms 排，复活后马上收起 */
export function deadPollDelay(respawnAt: number, now: number): number {
  const left = respawnAt - now
  return left > 0 && left < HINT_POLL_DEAD_MS ? left + 60 : HINT_POLL_DEAD_MS
}
