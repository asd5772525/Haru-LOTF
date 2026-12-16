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

/** 明确回到大厅的云顶大厅状态（不在匹配 / 确认里） */
const TFT_IDLE_LOBBY_STATES = new Set(['Frontend', 'SoloMode', 'SocialMode'])

/**
 * 云顶：等待接受的这几秒里出现这些日志 → 取消自动接受
 * （玩家自己点了拒绝 / 确认框超时 / 退出匹配 / 客户端关了）
 */
export function shouldCancelTftAccept(ev: TftLogEvent): boolean {
  if (ev.kind === 'exit') return true
  if (ev.kind === 'lobby') return TFT_IDLE_LOBBY_STATES.has(ev.state)
  if (ev.kind === 'party') {
    if (ev.name === 'AFK_CHECK') return false
    return /DECLIN|CANCEL|FAIL|ABORT|TIMEOUT|TIMED_OUT|EXPIRE|LEAVE|LEFT|DODGE/i.test(ev.name)
  }
  return false
}
