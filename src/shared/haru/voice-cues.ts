/**
 * 1.6.45 语音提示：所有提示音排队播放，互不重叠；同一种提示 5 秒内只播一次。
 * 纯逻辑（不碰 Audio），播放函数由调用方注入，便于测试。
 */

export type VoiceCue = 'connect' | 'update' | 'accept' | 'praise'

/** 同一种提示两次之间的最小间隔（两个客户端差不多同时连上 / 两次接受事件） */
export const CUE_DEDUPE_MS = 7_000

export interface CueQueue {
  /** 加入队列；返回是否真的排上了（被去重时 false） */
  push: (cue: VoiceCue, opts?: { force?: boolean }) => boolean
  /** 当前排队中（含正在播）的提示 */
  pending: () => VoiceCue[]
}

export function createCueQueue(
  play: (cue: VoiceCue) => Promise<void>,
  now: () => number = Date.now,
  dedupeMs = CUE_DEDUPE_MS
): CueQueue {
  const last = new Map<VoiceCue, number>()
  const queue: VoiceCue[] = []
  let running = false

  const run = async () => {
    if (running) return
    running = true
    try {
      while (queue.length) {
        try {
          await play(queue[0])
        } catch {
          // 播放失败（没有音频设备等）：跳过
        }
        queue.shift()
      }
    } finally {
      running = false
    }
  }

  return {
    push(cue, opts = {}) {
      const t = now()
      const prev = last.get(cue)
      if (!opts.force && prev != null && t - prev < dedupeMs) return false
      // 已经在排队等着播的同一种提示不再重复加
      if (!opts.force && queue.slice(1).includes(cue)) return false
      last.set(cue, t)
      queue.push(cue)
      void run()
      return true
    },
    pending: () => [...queue]
  }
}

/**
 * Haru 启动时：每次启动播一次「哈鲁哥真帅」（升级后的第一次启动也只播这一次，不重复）。
 * lastRunVersion = 上次运行记下的版本；返回这次要播的提示，以及是不是刚升级（给提示文字用）。
 */
export function launchCues(
  lastRunVersion: string | null,
  currentVersion: string,
  opts: { praise: boolean; alreadyPlayedThisLaunch: boolean }
): { cues: VoiceCue[]; upgraded: boolean } {
  const upgraded = !!lastRunVersion && lastRunVersion !== currentVersion
  if (opts.alreadyPlayedThisLaunch || !opts.praise) return { cues: [], upgraded }
  return { cues: ['praise'], upgraded }
}

/** 英雄联盟确认框：自动接受开着、自己的回应从未接受变成 Accepted 时算一次「自动接受成功」 */
export function isAutoAcceptSuccess(
  prev: string | null | undefined,
  next: string | null | undefined,
  autoAcceptEnabled: boolean
): boolean {
  return autoAcceptEnabled && next === 'Accepted' && prev !== 'Accepted'
}

/** 新版本可用：同一个版本号只提示一次 */
export function shouldAnnounceUpdate(
  isNew: boolean | undefined,
  version: string | null | undefined,
  announcedVersion: string | null
): boolean {
  return !!isNew && !!version && version !== announcedVersion
}
