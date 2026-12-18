/**
 * 云顶独立客户端（2026-11-04 / 18.6 起，云顶从英雄联盟客户端搬出去了）。
 * 英雄联盟客户端（LCU）里再也看不到云顶的匹配、确认框和对局阶段，所以要另外连云顶客户端的本机接口。
 *
 * 云顶客户端的接口没有公开文档，这里只做通用的事：
 * - 从命令行 / lockfile 找到所有本机接口（端口 + 令牌）
 * - 读 /help 列出所有接口，挑出和确认框（ready-check）有关的路径
 * - 收到确认框事件或轮询到「进行中、还没响应」就接受
 *
 * 本文件只放纯函数，便于单测。
 */

export const TFT_CLIENT_NAMESPACE = 'haru-tft-client-main'

export interface LocalApiCredential {
  /** 来源：进程名 / lockfile */
  source: string
  port: number
  token: string
  pid?: number
}

/** lockfile：`名字:pid:端口:密码:协议` */
export function parseLockfile(text: string, source = 'lockfile'): LocalApiCredential | null {
  const parts = text.trim().split(':')
  if (parts.length < 5) return null
  const port = Number(parts[2])
  const token = parts[3]
  if (!Number.isInteger(port) || port <= 0 || !token) return null
  return { source: `${source}(${parts[0]})`, port, token, pid: Number(parts[1]) || undefined }
}

/** 从一个进程的命令行里取出所有本机接口凭据（自己的 app-port，以及 Riot Client 的） */
export function parseCommandLineCredentials(
  name: string,
  commandLine: string,
  pid?: number
): LocalApiCredential[] {
  const arg = (key: string) =>
    new RegExp(`--${key}=("?)([^"\\s]+)\\1`).exec(commandLine)?.[2] ?? null
  const out: LocalApiCredential[] = []
  const appPort = Number(arg('app-port'))
  const appToken = arg('remoting-auth-token')
  if (appPort && appToken) out.push({ source: name, port: appPort, token: appToken, pid })
  const rcPort = Number(arg('riotclient-app-port'))
  const rcToken = arg('riotclient-auth-token')
  if (rcPort && rcToken) out.push({ source: `${name}→RiotClient`, port: rcPort, token: rcToken })
  return out
}

export function dedupeCredentials(list: LocalApiCredential[]) {
  const seen = new Set<string>()
  return list.filter((c) => {
    const k = `${c.port}:${c.token}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** 把 /help 返回的 JSON 里所有像路径的字符串收集起来（不同客户端格式不一样，全部遍历） */
export function collectApiPaths(help: unknown): string[] {
  const out = new Set<string>()
  const walk = (v: unknown, depth: number) => {
    if (depth > 8 || v == null) return
    if (typeof v === 'string') {
      const m = /^(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?(\/[A-Za-z0-9_\-{}/.:]+)$/.exec(v.trim())
      if (m && m[1].length > 2) out.add(m[1])
      return
    }
    if (Array.isArray(v)) {
      for (const x of v) walk(x, depth + 1)
      return
    }
    if (typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
        if (k.startsWith('/')) out.add(k)
        walk(x, depth + 1)
      }
    }
  }
  walk(help, 0)
  return [...out].sort()
}

const READY_RE = /ready[-_]?check/i

/** 和确认框有关的路径：用来轮询的（不带参数、不是动作）和接受动作 */
export function pickReadyCheckPaths(paths: string[]) {
  const ready = paths.filter((p) => READY_RE.test(p) && !p.includes('{'))
  const accept = ready.filter((p) => /\/accept$/i.test(p))
  const state = ready.filter((p) => !/\/(accept|decline)$/i.test(p))
  return { state, accept }
}

/** 有意思的路径（写进诊断日志，方便以后适配）：匹配、确认框、对局阶段、大厅 */
export function interestingPaths(paths: string[]) {
  return paths.filter((p) => /match|ready|queue|gameflow|game-?flow|lobby|session|phase/i.test(p))
}

/** 状态路径对应的接受路径：优先用 /help 里列出的，否则按 LCU 的习惯拼 /accept */
export function acceptPathFor(statePath: string, known: string[]) {
  const exact = `${statePath.replace(/\/$/, '')}/accept`
  if (known.includes(exact)) return exact
  const base = statePath.replace(/\/[^/]*$/, '')
  return known.find((p) => p.startsWith(base) && /\/accept$/i.test(p)) ?? exact
}

/**
 * 确认框数据是否「正在等我接受」。
 * LCU 的格式是 { state: 'InProgress', playerResponse: 'None' }；云顶客户端可能字段不同，
 * 所以只要求「进行中」并且自己还没明确接受 / 拒绝。
 */
export function isPendingReadyCheck(data: any): boolean {
  if (!data || typeof data !== 'object') return false
  const state = String(data.state ?? data.status ?? data.readyCheckState ?? '')
  if (!/^in[-_ ]?progress$|^pending$|^active$/i.test(state)) return false
  const resp = String(data.playerResponse ?? data.response ?? data.localPlayerResponse ?? 'None')
  if (/accepted|declined/i.test(resp)) return false
  if (data.hasAccepted === true || data.accepted === true) return false
  return true
}

/** 从事件 / 接口数据里读出对局阶段（gameflow-phase 一类） */
export function phaseFromEvent(uri: string, data: unknown): string | null {
  if (!/phase/i.test(uri)) return null
  if (typeof data === 'string') return data
  if (data && typeof data === 'object') {
    const p = (data as any).phase ?? (data as any).gameflowPhase ?? (data as any).state
    return typeof p === 'string' ? p : null
  }
  return null
}

export function isInGamePhase(phase: string | null) {
  return !!phase && /^(InProgress|GameStart|Reconnect|InGame|Loading)$/i.test(phase)
}

export interface TftClientStatus {
  /** 找到的本机接口数量 */
  apis: { source: string; port: number; connected: boolean; paths: number }[]
  /** 认出的确认框路径 */
  readyCheckPaths: string[]
  /** 最近看到的事件路径（去重，最多 40 条） */
  recentEventUris: string[]
  phase: string | null
  lastReadyCheckAt: number | null
  lastAcceptAt: number | null
  lastAcceptResult: string | null
  /** 正在读的云顶客户端日志；null = 没找到 */
  logFile?: string | null
  /** 云顶客户端是否开着（日志里最后不是退出） */
  clientActive?: boolean
  /** 日志里最后的大厅状态（ETFTLobbyState） */
  lobbyState?: string | null
  /** 接受云顶对局要用的会话（来自英雄联盟客户端）是否已备好 */
  sessionReady?: boolean
  /** 英雄联盟客户端是否连着（接受云顶对局要借它的会话） */
  lcuConnected?: boolean
  /** 云顶日志最后写入时间（ms） */
  logWriteAt?: number | null
  /** 接受会话最后刷新时间（ms） */
  sessionAt?: number | null
  /** 云顶进程（TFT*.exe）是否在运行 */
  processRunning?: boolean
  /** 云顶自动接受的最近记录（诊断用） */
  acceptTrace?: string[]
  /** 画面点击兜底不可用的原因（1.6.43：原生模块太旧 / 非 Windows）；可用时 null */
  screenFallbackUnavailable?: string | null
}

// ---------------------------------------------------------------------------
// 云顶独立客户端（虚幻引擎）日志
// 客户端不开本机接口给第三方，但会把大厅状态和服务端推送写进
// %LOCALAPPDATA%/TFT/Saved/Logs/TFT.log，例如：
//   Entering LobbyState[ETFTLobbyState::Matchmaking]
//   TFTPartiesService_0: Event[AFK_CHECK] received      ← 对局已找到（确认框）

export type TftLogEvent =
  | { kind: 'lobby'; state: string }
  | { kind: 'party'; name: string }
  | { kind: 'joining' }
  | { kind: 'exit' }

export function parseTftLogLine(line: string): TftLogEvent | null {
  let m = /Entering LobbyState\[ETFTLobbyState::(\w+)\]/.exec(line)
  if (m) return { kind: 'lobby', state: m[1] }
  m = /PartiesService\w*: Event\[(\w+)\] received/.exec(line)
  if (m) return { kind: 'party', name: m[1] }
  if (/Joining game server at Host\[/.test(line)) return { kind: 'joining' }
  if (/LogExit: Exiting\./.test(line)) return { kind: 'exit' }
  // 服务名换了写法时的兜底：只认服务端推送的 Event[AFK_CHECK]（1.6.31 的宽松规则会把别的行当成确认框，已去掉）
  if (/\bEvent\[AFK_CHECK\]/.test(line)) return { kind: 'party', name: 'AFK_CHECK' }
  return null
}

/** 云顶客户端大厅状态 → 和 LCU 一样的阶段名（小窗、顶栏都按这个判断） */
export function phaseOfTftLobbyState(state: string): string {
  switch (state) {
    case 'Matchmaking':
      return 'Matchmaking'
    case 'InGame':
      return 'InProgress'
    case 'Reconnect':
      return 'Reconnect'
    case 'EndOfGameInterstitial':
    case 'EndOfGameSummary':
      return 'EndOfGame'
    default:
      return 'Lobby' // Frontend / SoloMode / SocialMode 等
  }
}

/** 接受对局的请求体（云顶不选英雄、技能，其余留空） */
export const TFT_AFK_READY_BODY = {
  additionalInventoryJWT: '',
  afkReady: true,
  initialSpellIds: [] as number[],
  lastSelectedSkinIdByChampionId: {},
  simplifiedInventoryJWT: ''
}
