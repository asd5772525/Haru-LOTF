/**
 * 自动接受对局的判断（纯逻辑，主进程两条路径共用，便于单测）
 * - 英雄联盟客户端（LCU）：gameflow 阶段 + /lol-matchmaking/v1/ready-check
 * - 云顶独立客户端：TFT.log 里的大厅状态 / 派对事件
 */
import type { TftLogEvent } from './tft-client'

export interface ReadyCheckLike {
  state?: string | null
  playerResponse?: string | null
}

/** LCU：现在是否该（继续）准备自动接受。玩家已经接受 / 拒绝过就不再动 */
export function shouldAutoAcceptLcu(
  phase: string | null | undefined,
  rc: ReadyCheckLike | null | undefined
): boolean {
  const resp = rc?.playerResponse
  if (resp && resp !== 'None') return false
  if (rc?.state === 'InProgress') return true
  return phase === 'ReadyCheck'
}

/** 刚接受过一次后的冷却：避免事件 + 轮询在客户端更新 playerResponse 之前重复接受 */
export const LCU_ACCEPT_COOLDOWN_MS = 2500

export function inCooldown(lastAt: number, now: number, ms: number) {
  return lastAt > 0 && now - lastAt < ms
}

/**
 * 云顶：等待接受的这几秒里出现这些日志 → 取消自动接受。
 * 只认明确证据：客户端退出、已经在连游戏服务器。
 * 大厅状态（Frontend / SoloMode / SocialMode）和猜的事件名都不算——
 * 1.6.32 按这些取消，结果客户端在确认框前后切回 Frontend 时把真正的接受也取消了。
 */
export function shouldCancelTftAccept(ev: TftLogEvent): boolean {
  return ev.kind === 'exit' || ev.kind === 'joining'
}
