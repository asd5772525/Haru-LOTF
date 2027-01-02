/**
 * 1.6.45 语音提示：所有提示音排队播放，互不重叠；同一种提示 5 秒内只播一次。
 * 纯逻辑（不碰 Audio），播放函数由调用方注入，便于测试。
 */

export type VoiceCue = 'connect' | 'update' | 'accept' | 'praise'

/** 同一种提示两次之间的最小间隔（两个客户端差不多同时连上 / 两次接受事件） */
export const CUE_DEDUPE_MS = 7_000

/**
 * 1.6.53：减少语音密度
 * - 同一种提示的最小间隔按种类：连接 30 分钟（1.6.60，原 3 分钟）、接受 30 秒、其它 7 秒；
 * - 「连接成功」是最不重要的：30 秒内已有任何提示（如启动时的「哈鲁哥真帅」）就不播。
 */
export const CUE_DEDUPE_BY_KIND: Partial<Record<VoiceCue, number>> = {
  // 1.6.60：连接提示 3 分钟 → 30 分钟（断线重连、切账号不再反复播）
  connect: 30 * 60_000,
  accept: 30_000
}
export const CONNECT_QUIET_MS = 30_000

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
  let lastAny: number | null = null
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
      const gap = CUE_DEDUPE_BY_KIND[cue] ?? dedupeMs
      if (!opts.force && prev != null && t - prev < gap) return false
      if (
        !opts.force &&
        cue === 'connect' &&
        (queue.length > 0 || (lastAny != null && t - lastAny < CONNECT_QUIET_MS))
      )
        return false
      // 已经在排队等着播的同一种提示不再重复加
      if (!opts.force && queue.slice(1).includes(cue)) return false
      last.set(cue, t)
      lastAny = t
      queue.push(cue)
      void run()
      return true
    },
    pending: () => [...queue]
  }
}

/**
 * Haru 启动时播一句启动问候（升级后的第一次启动也只播这一次，不重复）。
 * 1.6.60：降低频次——距上次问候不足 20 小时不播（一天最多一次）。
 * lastRunVersion = 上次运行记下的版本；返回这次要播的提示，以及是不是刚升级（给提示文字用）。
 */
export function launchCues(
  lastRunVersion: string | null,
  currentVersion: string,
  opts: {
    praise: boolean
    alreadyPlayedThisLaunch: boolean
    /** 1.6.60：上次播启动问候的时间；距今不足 GREETING_MIN_GAP_MS 就不播 */
    lastGreetingAt?: number | null
    now?: number
  }
): { cues: VoiceCue[]; upgraded: boolean } {
  const upgraded = !!lastRunVersion && lastRunVersion !== currentVersion
  if (opts.alreadyPlayedThisLaunch || !opts.praise) return { cues: [], upgraded }
  const now = opts.now ?? Date.now()
  if (opts.lastGreetingAt != null && now - opts.lastGreetingAt < GREETING_MIN_GAP_MS)
    return { cues: [], upgraded }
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

/**
 * 1.6.60 启动问候改成 3 句轮播：原来每次都是「哈鲁哥真帅」，听多了腻。
 * - 每次从 GREETING_LINES 里随机挑一条，不和上一次重复；
 * - 原版「哈鲁哥真帅」留作彩蛋，约 1/10 概率出现（也不会连续两次）。
 */
export const GREETING_LINES = [
  // 1.6.108：换成英文男声 6 句（与「连接成功」同一音色），替换原 3 句中文
  'Welcome back, Summoner.',
  'The Rift awaits.',
  "Systems ready. Let's play.",
  'Good to see you again, Commander.',
  'Hextech core online. Welcome back.',
  'The board is set. Your move.'
] as const

/** 两次启动问候之间的最小间隔：20 小时（一天最多一次） */
export const GREETING_MIN_GAP_MS = 20 * 60 * 60_000

/** 彩蛋：原版「哈鲁哥真帅」，用 -1 表示 */
export const GREETING_EASTER_EGG = -1
export const GREETING_EASTER_EGG_CHANCE = 0.1

/**
 * 挑这次播哪条问候：返回 GREETING_LINES 的下标，或 GREETING_EASTER_EGG。
 * last = 上次播的（null 表示没播过），random 注入便于测试。
 */
export function pickGreeting(last: number | null, random: () => number = Math.random): number {
  if (last !== GREETING_EASTER_EGG && random() < GREETING_EASTER_EGG_CHANCE)
    return GREETING_EASTER_EGG
  const n = GREETING_LINES.length
  const candidates = Array.from({ length: n }, (_, i) => i).filter((i) => i !== last)
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))]
}

/**
 * 1.6.65 话多程度：一个开关管全部语音，不用逐个找。
 * - quiet 安静：只在关键时刻开口（自动接受成功、新版本可用）
 * - normal 适中：按各项开关（默认）
 * - chatty 话多：启动问候每次打开都播（不受一天一次限制）
 * 各项单独的开关仍然生效（关掉的永远不播）。
 */
export type VoiceLevel = 'quiet' | 'normal' | 'chatty'

export const VOICE_LEVELS: { value: VoiceLevel; label: string; desc: string }[] = [
  { value: 'quiet', label: '安静', desc: '只播自动接受成功、新版本可用' },
  { value: 'normal', label: '适中', desc: '按下面各项开关' },
  { value: 'chatty', label: '话多', desc: '启动问候每次打开都播' }
]

export function voiceLevelAllows(
  level: VoiceLevel | string | null | undefined,
  cue: VoiceCue
): boolean {
  if (level === 'quiet') return cue === 'accept' || cue === 'update'
  return true
}

export function normalizeVoiceLevel(v: unknown): VoiceLevel {
  return v === 'quiet' || v === 'chatty' ? v : 'normal'
}
