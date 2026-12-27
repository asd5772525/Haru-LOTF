/**
 * 1.6.38「连接成功音效」：什么时候响。
 *
 * - 只在「没连上 → 连上」那一下响；一直连着不响；
 * - 断线重连很快（客户端重启、网络抖动、状态来回跳）不重复响：同一个目标两次之间至少隔 minGapMs，
 *   而且断开时间短于 minOfflineMs 的「重连」不算新连接；
 * - 程序刚启动时如果客户端已经开着，也算一次连接（响一次）。
 */

export interface ChimeGate {
  connected: boolean
  /** 上次响的时间 */
  lastPlayedAt: number | null
  /** 最近一次断开的时间 */
  lastDropAt: number | null
}

export const CHIME_MIN_GAP_MS = 60_000
/** 1.6.49：音效（J1「系统上线」v2，放慢 + 前后留白）时长约 5.4 s（1.6.44 版 3.9 s） */
export const CONNECT_SOUND_DURATION_MS = 5_400
/** 两个客户端差不多同时连上时只响一次；必须比音效长，否则第二次会把正在播的打断重播 */
export const CHIME_ANY_GAP_MS = 7_000
export const CHIME_MIN_OFFLINE_MS = 15_000

export function newChimeGate(): ChimeGate {
  return { connected: false, lastPlayedAt: null, lastDropAt: null }
}

/** 输入一次新的连接状态，返回新的门状态和这次要不要响 */
export function stepChimeGate(
  gate: ChimeGate,
  connected: boolean,
  now: number,
  opts: { minGapMs?: number; minOfflineMs?: number } = {}
): { gate: ChimeGate; play: boolean } {
  const minGap = opts.minGapMs ?? CHIME_MIN_GAP_MS
  const minOffline = opts.minOfflineMs ?? CHIME_MIN_OFFLINE_MS
  if (connected === gate.connected) return { gate, play: false }
  if (!connected) return { gate: { ...gate, connected: false, lastDropAt: now }, play: false }
  const briefDrop =
    gate.lastDropAt != null && now - gate.lastDropAt < minOffline && gate.lastPlayedAt != null
  const tooSoon = gate.lastPlayedAt != null && now - gate.lastPlayedAt < minGap
  const play = !briefDrop && !tooSoon
  return {
    gate: {
      connected: true,
      lastDropAt: gate.lastDropAt,
      lastPlayedAt: play ? now : gate.lastPlayedAt
    },
    play
  }
}
