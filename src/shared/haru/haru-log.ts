/**
 * 1.6.63 播报流：Haru 做过的事、说过的话按时间记下来，顶栏「播报」里看。
 * 纯逻辑（不碰 Vue / 存储），方便测试。
 */

export type HaruLogTag =
  'CONNECT' | 'QUEUE' | 'MATCH' | 'GAME' | 'AUTO' | 'UPDATE' | 'VOICE' | 'INFO' | 'STATUS' | 'LOBBY'

export type HaruLogTone = 'ok' | 'info' | 'warn' | 'bad'

/** 1.6.67：播报标签的中文名（播报按钮和指挥台共用） */
export const HARU_LOG_TAG_LABEL: Record<HaruLogTag, string> = {
  CONNECT: '连接',
  QUEUE: '排队',
  MATCH: '对局',
  GAME: '游戏',
  AUTO: '自动',
  UPDATE: '更新',
  VOICE: '语音',
  INFO: '信息',
  STATUS: '状态',
  LOBBY: '房间'
}

export interface HaruLogEntry {
  /** 毫秒时间戳 */
  t: number
  tag: HaruLogTag
  text: string
  tone: HaruLogTone
}

export const HARU_LOG_MAX = 120

/** 同一条（tag + text）这么短时间内重复出现只记一次（状态抖动、重复事件） */
export const HARU_LOG_DEDUPE_MS = 10_000

/** 追加一条，返回新数组（最新的在最后，超出上限丢最旧的） */
export function appendLog(
  list: readonly HaruLogEntry[],
  entry: HaruLogEntry,
  max = HARU_LOG_MAX
): HaruLogEntry[] {
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i]
    if (entry.t - e.t > HARU_LOG_DEDUPE_MS) break
    if (e.tag === entry.tag && e.text === entry.text) return list as HaruLogEntry[]
  }
  const next = [...list, entry]
  return next.length > max ? next.slice(next.length - max) : next
}

export function formatLogTime(t: number) {
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** 游戏流程阶段 → 播报（null = 这个阶段不播） */
export function phaseLog(
  phase: string | null | undefined,
  queueName?: string | null
): { tag: HaruLogTag; text: string; tone: HaruLogTone } | null {
  const q = queueName ? ` · ${queueName}` : ''
  switch (phase) {
    case 'Lobby':
      return { tag: 'QUEUE', text: `进入房间${q}`, tone: 'info' }
    case 'Matchmaking':
      return { tag: 'QUEUE', text: `开始排队${q}`, tone: 'info' }
    case 'ReadyCheck':
      return { tag: 'MATCH', text: '找到对局', tone: 'ok' }
    case 'ChampSelect':
      return { tag: 'MATCH', text: `进入选人${q}`, tone: 'ok' }
    case 'InProgress':
      return { tag: 'GAME', text: '对局开始，祝好运', tone: 'ok' }
    case 'EndOfGame':
      return { tag: 'GAME', text: '对局结束', tone: 'info' }
    default:
      return null
  }
}

/** 语音提示对应的字幕（播报流里显示「说了什么」） */
export const VOICE_SUBTITLES: Record<string, string> = {
  connect: '「客户端已连接。」',
  accept: '「已接受，祝好运。」',
  update: '「有新版本可用。」',
  praise: '「欢迎回来。」'
}
