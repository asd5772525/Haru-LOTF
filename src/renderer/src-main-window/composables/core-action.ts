/**
 * 1.6.97：指挥台中央核心的状态机（纯函数，单测见 core-action.test.ts）。
 * 每种状态只有一个主操作（或不可点），托台上两行字：第一行模式名，第二行状态。
 * 也覆盖「只开着云顶客户端、英雄联盟没连」的情况。
 */
import { LCU_PHASE_TEXT, TFT_LOBBY_TEXT, mmss } from '@main-window/components/topbar/hint-status'

/** 核心的外观（HubCore 的 is-* 类） */
export type CoreVisual = 'idle' | 'queue' | 'ready' | 'game' | 'off'

/** 点核心会做什么；null = 不可点 */
export type CoreActionKind =
  | 'create-and-start'
  | 'start'
  | 'cancel'
  | 'accept'
  | 'play-again'
  | 'reconnect'
  | 'tft-accept'
  | 'go-tft'
  /** 1.6.110：没有房间时核心两侧摆着模式，点核心 = 把焦点放到模式上 */
  | 'pick'
  | null

export interface CoreInput {
  connected: boolean
  /** 英雄联盟客户端阶段（没连时随便） */
  phase: string | null | undefined
  /** 核心用的模式（当前房间的 / 上次的） */
  mode: { label: string; unavailable?: boolean } | null
  /** 客户端给的当前队列名（房间 / 匹配中） */
  queueName?: string
  lobby?: { isCustom: boolean; isLeader: boolean; customName?: string } | null
  search?: { timeInQueue?: number | null; estimatedQueueTime?: number | null } | null
  /** 排队限制剩余秒数（本地每秒走），0 = 没有 */
  penaltyLeft?: number
  readyCheck?: {
    accepted: boolean
    /** 自动接受还剩几秒；null = 没在倒计时 */
    autoAcceptIn: number | null
    /** 自动接受延迟总秒数（算进度用） */
    autoAcceptTotal?: number
  } | null
  /** 自己这局的英雄名（选人 / 对局中） */
  champName?: string
  /** 城邦动词（「敲敲蘑菇」之类） */
  verb?: string
  busy?: boolean
  /** 1.6.110：核心两侧正摆着「选择模式」（hubPickerVisible） */
  picking?: boolean
  /** 1.6.110：英雄联盟里挂着的是别的模式（大乱斗）的房间，但指挥台已切到云顶（云顶后打开）→ 核心显示云顶 */
  lobbyYieldsToTft?: boolean
  tft?: {
    active: boolean
    lobbyState: string | null | undefined
    /** 云顶确认框正在等接受 */
    readyPending: boolean
    /** 接受要用的会话已备好 */
    sessionReady: boolean
    autoAcceptOn: boolean
  } | null
}

export interface CoreAction {
  /** 状态名（调试 / 测试用） */
  kind: string
  visual: CoreVisual
  action: CoreActionKind
  /** 读屏 / 悬停：点一下会做什么 */
  label: string
  /** 托台第一行：模式名 */
  mode: string
  /** 托台第二行：状态 */
  status: string
  /** 点亮环的进度 0–1；null = 不点亮 */
  progress: number | null
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

const TFT_GAME_STATES = new Set([
  'InGame',
  'Reconnect',
  'EndOfGameInterstitial',
  'EndOfGameSummary'
])

function tftAction(t: NonNullable<CoreInput['tft']>): CoreAction {
  const mode = '云顶之弈'
  if (t.readyPending) {
    if (!t.sessionReady)
      return {
        kind: 'tft-ready-blocked',
        visual: 'ready',
        action: null,
        label: '需开着英雄联盟客户端才能代接',
        mode,
        status: '对局已找到 · 需开着英雄联盟客户端才能代接',
        progress: null
      }
    return {
      kind: 'tft-ready',
      visual: 'ready',
      action: 'tft-accept',
      label: '接受对局',
      mode,
      status: t.autoAcceptOn ? '对局已找到 · 正在自动接受' : '对局已找到 · 点核心接受',
      progress: null
    }
  }
  const text = t.lobbyState ? (TFT_LOBBY_TEXT[t.lobbyState] ?? t.lobbyState) : '主界面'
  if (t.lobbyState === 'Matchmaking')
    return {
      kind: 'tft-queue',
      visual: 'queue',
      action: null,
      label: '云顶匹配中',
      mode,
      status: '云顶 · 匹配中 · 在云顶客户端里取消',
      progress: null
    }
  if (t.lobbyState && TFT_GAME_STATES.has(t.lobbyState))
    return {
      kind: 'tft-game',
      visual: 'game',
      action: null,
      label: `云顶${text}`,
      mode,
      status: `云顶 · ${text}`,
      progress: null
    }
  return {
    kind: 'tft-idle',
    visual: 'idle',
    action: 'go-tft',
    label: '去云顶阵容',
    mode,
    status: `云顶 · ${text} · 点核心看阵容`,
    progress: null
  }
}

export function coreActionOf(i: CoreInput): CoreAction {
  const verb = i.verb ? `${i.verb} · ` : ''
  const tftOn = !!i.tft?.active
  if (!i.connected) {
    if (tftOn) return tftAction(i.tft!)
    return {
      kind: 'off',
      visual: 'off',
      action: null,
      label: '未连接客户端',
      mode: '',
      status: '未连接客户端',
      progress: null
    }
  }
  const p = i.phase || 'None'
  // 英雄联盟在主界面、云顶在排 / 在打 / 有确认框：显示云顶
  if (
    p === 'None' &&
    tftOn &&
    (i.tft!.readyPending || (i.tft!.lobbyState && i.tft!.lobbyState !== 'Frontend'))
  )
    return tftAction(i.tft!)
  // 1.6.110：英雄联盟只是停在别的模式的房间里、指挥台已切到云顶（云顶后打开）：核心也显示云顶
  if (p === 'Lobby' && tftOn && i.lobbyYieldsToTft && !i.busy) return tftAction(i.tft!)

  const modeName = i.queueName || i.mode?.label || ''
  if (i.busy)
    return {
      kind: 'busy',
      visual: 'game',
      action: null,
      label: '处理中',
      mode: modeName,
      status: '处理中…',
      progress: null
    }
  const penalty = Math.max(0, Math.ceil(i.penaltyLeft ?? 0))

  switch (p) {
    case 'None': {
      if (i.picking)
        return {
          kind: 'pick',
          visual: 'idle',
          action: 'pick',
          label: '选择模式',
          mode: '选择模式',
          status: `${verb}点两侧的模式建房间`,
          progress: null
        }
      if (!i.mode)
        return {
          kind: 'no-mode',
          visual: 'off',
          action: null,
          label: '没有可用模式',
          mode: '',
          status: '没有可用模式',
          progress: null
        }
      return {
        kind: 'idle',
        visual: 'idle',
        action: 'create-and-start',
        label: `开始匹配：${i.mode.label}`,
        mode: i.mode.label,
        status: i.mode.unavailable ? '请在云顶客户端里开房' : `${verb}开始匹配`,
        progress: null
      }
    }
    case 'Lobby': {
      if (i.lobby?.isCustom)
        return {
          kind: 'custom',
          visual: 'game',
          action: null,
          label: '自定义房间',
          mode: i.lobby.customName || '自定义',
          status: '自定义房间 · 在客户端里开始',
          progress: null
        }
      if (i.lobby && !i.lobby.isLeader)
        return {
          kind: 'lobby-wait',
          visual: 'game',
          action: null,
          label: '等待房主开始',
          mode: modeName,
          status: '等待房主开始',
          progress: null
        }
      if (penalty > 0)
        return {
          kind: 'penalty',
          visual: 'game',
          action: null,
          label: '排队限制',
          mode: modeName,
          status: `排队限制 · 剩 ${mmss(penalty)}`,
          progress: null
        }
      return {
        kind: 'lobby',
        visual: 'idle',
        action: 'start',
        label: '开始匹配',
        mode: modeName,
        status: `${verb}开始匹配 · 房间已就绪`,
        progress: null
      }
    }
    case 'Matchmaking':
    case 'CheckedIntoTournament': {
      const t = i.search?.timeInQueue
      const est = i.search?.estimatedQueueTime ?? 0
      const timer = typeof t === 'number' ? ` ${mmss(t)}` : ''
      return {
        kind: penalty > 0 ? 'queue-penalty' : 'queue',
        visual: 'queue',
        action: 'cancel',
        label: '取消匹配',
        mode: modeName,
        status:
          penalty > 0
            ? `排队限制 · 剩 ${mmss(penalty)} · 点核心取消`
            : `匹配中${timer}${est > 0 ? ` · 预计 ${mmss(est)}` : ''} · 点核心取消`,
        progress: typeof t === 'number' && est > 0 ? clamp01(t / est) : null
      }
    }
    case 'ReadyCheck': {
      const rc = i.readyCheck
      if (rc?.accepted)
        return {
          kind: 'accepted',
          visual: 'game',
          action: null,
          label: '已接受',
          mode: modeName,
          status: '已接受 · 等待其他玩家',
          progress: null
        }
      const left = rc?.autoAcceptIn
      const auto = typeof left === 'number' && left > 0
      return {
        kind: 'ready',
        visual: 'ready',
        action: 'accept',
        label: auto ? '立即接受' : '接受对局',
        mode: modeName,
        status: auto
          ? `${left!.toFixed(1)} 秒后自动接受 · 点核心立即接受`
          : `对局已找到 · ${verb}接受`,
        progress:
          auto && rc?.autoAcceptTotal && rc.autoAcceptTotal > 0
            ? clamp01(1 - left! / rc.autoAcceptTotal)
            : null
      }
    }
    case 'ChampSelect':
      return {
        kind: 'champ-select',
        visual: 'game',
        action: null,
        label: '选人中',
        mode: modeName,
        status: `${i.champName ? `${i.champName} · ` : ''}选人中`,
        progress: null
      }
    case 'GameStart':
    case 'InProgress':
      return {
        kind: 'in-game',
        visual: 'game',
        action: null,
        label: '对局中',
        mode: modeName,
        status: `${i.champName ? `${i.champName} · ` : ''}${LCU_PHASE_TEXT[p]}`,
        progress: null
      }
    case 'Reconnect':
      return {
        kind: 'reconnect',
        visual: 'ready',
        action: 'reconnect',
        label: '重新连接',
        mode: modeName,
        status: '对局还在进行 · 点核心重新连接',
        progress: null
      }
    case 'WaitingForStats':
      return {
        kind: 'stats',
        visual: 'game',
        action: null,
        label: '结算中',
        mode: modeName,
        status: '结算中…',
        progress: null
      }
    case 'PreEndOfGame':
    case 'EndOfGame':
      return {
        kind: 'end',
        visual: 'idle',
        action: 'play-again',
        label: '再来一局',
        mode: modeName,
        status: '本局结束 · 点核心再来一局',
        progress: null
      }
    default:
      return {
        kind: 'other',
        visual: 'game',
        action: null,
        label: LCU_PHASE_TEXT[p] ?? p,
        mode: modeName,
        status: LCU_PHASE_TEXT[p] ?? p,
        progress: null
      }
  }
}

/**
 * 1.6.97：云顶确认框是否还在等接受：最近 12 秒内看到确认框，且之后没有成功接受。
 * （lastAcceptAt 在发出请求时就记下，结果 ok 才算接上）
 */
export function tftReadyPending(
  st: {
    lastReadyCheckAt?: number | null
    lastAcceptAt?: number | null
    lastAcceptResult?: string | null
  } | null,
  now: number
): boolean {
  const rc = st?.lastReadyCheckAt
  if (!rc || now - rc > 12_000) return false
  const acc = st?.lastAcceptAt
  if (acc && acc >= rc && (st?.lastAcceptResult ?? '').startsWith('ok')) return false
  return true
}
