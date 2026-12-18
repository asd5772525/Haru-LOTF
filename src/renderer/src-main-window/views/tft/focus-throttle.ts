/**
 * 云顶数据同步「切回窗口时检查」的节流（1.6.43）。
 *
 * 1.6.40 起已经有 5 分钟间隔，但只按「上次检查成功」的时间算：断网 / 接口出错时每次切回窗口都会再查一遍；
 * 启动检查还没结束时切回窗口也会再排一次。现在按「上次开始检查」的时间算（不论成功失败、哪种触发），
 * 正在检查时也不再触发。
 */

/** 切回窗口触发检查的最小间隔 */
export const FOCUS_MIN_GAP = 5 * 60 * 1000

export interface FocusCheckState {
  now: number
  /** 页面不可见（最小化 / 切到别的标签）时不查 */
  hidden: boolean
  /** 正在检查（启动、定时、手动或上一次切回窗口触发的） */
  inFlight: boolean
  /** 上次开始检查的时间（任何触发、不论成功失败）；从没查过为 null */
  lastAttemptAt: number | null
  /** 上次检查成功的时间（旧逻辑用的，两者取较晚的） */
  lastCheckedAt: number | null
}

export function shouldCheckOnFocus(s: FocusCheckState, gap = FOCUS_MIN_GAP): boolean {
  if (s.hidden || s.inFlight) return false
  const last = Math.max(s.lastAttemptAt ?? 0, s.lastCheckedAt ?? 0)
  if (last > 0 && s.now - last < gap) return false
  return true
}
