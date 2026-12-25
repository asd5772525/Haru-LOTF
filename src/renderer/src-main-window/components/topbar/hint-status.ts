import type { TftClientStatus } from '@shared/haru/tft-client'

export type Light = 'ok' | 'warn' | 'off' | 'bad'

export const LCU_PHASE_TEXT: Record<string, string> = {
  None: '已连接',
  Lobby: '房间',
  Matchmaking: '匹配中',
  CheckedIntoTournament: '匹配中',
  ReadyCheck: '确认框',
  ChampSelect: '选人',
  GameStart: '进入对局',
  InProgress: '对局中',
  Reconnect: '重连',
  WaitingForStats: '结算',
  PreEndOfGame: '结算',
  EndOfGame: '结算'
}

export const TFT_LOBBY_TEXT: Record<string, string> = {
  Frontend: '主界面',
  SoloMode: '房间',
  SocialMode: '房间',
  Matchmaking: '匹配中',
  Reconnect: '重连',
  InGame: '对局中',
  EndOfGameInterstitial: '结算',
  EndOfGameSummary: '结算'
}

export function lcuLight(connected: boolean, connecting: boolean, phase: string | null | undefined) {
  if (connected) return { light: 'ok' as Light, text: LCU_PHASE_TEXT[phase ?? 'None'] ?? phase ?? '已连接' }
  if (connecting) return { light: 'warn' as Light, text: '连接中' }
  return { light: 'off' as Light, text: '未打开' }
}

export function tftLight(st: TftClientStatus | null) {
  if (!st) return { light: 'off' as Light, text: '检测中' }
  if (!st.clientActive) return { light: 'off' as Light, text: '未打开' }
  if (st.lobbyState) return { light: 'ok' as Light, text: TFT_LOBBY_TEXT[st.lobbyState] ?? st.lobbyState }
  return { light: 'warn' as Light, text: '已打开' }
}

/** 云顶自动接受失败原因 → 用户看得懂的原因和下一步 */
export function explainAcceptFailure(result: string | null | undefined) {
  const r = (result ?? '').replace(/^fail\s*/, '')
  if (/英雄联盟客户端未连接|会话/.test(r))
    return { reason: '英雄联盟客户端未连接', fix: '云顶要同时开着英雄联盟客户端，开着后会自动重新备好会话' }
  if (/大区服务地址|令牌/.test(r))
    return { reason: '读不到接受会话', fix: '英雄联盟客户端刚启动时可能还没准备好，稍等片刻会自动重试' }
  if (/\b401\b|\b403\b/.test(r))
    return { reason: '会话已过期（服务器拒绝）', fix: '会自动刷新会话；如果一直这样，重启英雄联盟客户端' }
  if (/\b404\b|\b409\b|\b410\b/.test(r))
    return { reason: '确认框已结束', fix: '可能已经手动接受或超时，下一局会照常自动接受' }
  if (/timeout|ECONN|ETIMEDOUT|ENOTFOUND|network|网络/i.test(r))
    return { reason: '网络请求失败', fix: '检查网络或加速器，下一局会再试' }
  return { reason: r || '未知原因', fix: '下一局会再试；一直失败请到设置里导出诊断' }
}

export function agoText(ms: number | null | undefined, now = Date.now()) {
  if (!ms) return ''
  const s = Math.max(0, (now - ms) / 1000)
  if (s < 10) return `${s.toFixed(1)} 秒前`
  if (s < 60) return `${Math.round(s)} 秒前`
  if (s < 3600) return `${Math.round(s / 60)} 分钟前`
  return `${Math.round(s / 3600)} 小时前`
}

export function hms(ms: number) {
  return new Date(ms).toLocaleTimeString('zh-CN', { hour12: false })
}

/** 秒 → 「1:05」 */
export function mmss(sec: number) {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export interface NowStatusInput {
  lcuConnected: boolean
  phase: string | null | undefined
  /** 队列名（客户端给的 description / name） */
  queueName?: string | null
  /** 选人阶段自己选中的英雄名 */
  champName?: string | null
  /** 匹配中：已排秒数 / 预计秒数 */
  timeInQueue?: number | null
  estimatedQueueTime?: number | null
  /** 云顶独立客户端大厅状态 */
  tftActive: boolean
  tftLobbyState?: string | null
}

/**
 * 1.6.60：顶栏中间「现在在干嘛」一行字。只用已有的客户端状态拼，不新增数据源。
 * 返回 null 表示没什么可说（顶栏中间留给搜索入口）。
 */
export function nowStatus(i: NowStatusInput): { tone: 'live' | 'idle' | 'off'; text: string; sub: string } | null {
  if (i.lcuConnected && i.phase && i.phase !== 'None') {
    const phaseText = LCU_PHASE_TEXT[i.phase] ?? i.phase
    const queue = i.queueName?.trim() || ''
    let sub = ''
    if (i.phase === 'Matchmaking' && typeof i.timeInQueue === 'number') {
      sub = `已排 ${mmss(i.timeInQueue)}`
      if (i.estimatedQueueTime && i.estimatedQueueTime > 0) sub += ` / 预计 ${mmss(i.estimatedQueueTime)}`
    } else if (i.phase === 'ChampSelect') {
      sub = i.champName ? `已选 ${i.champName}` : '还没选英雄'
    }
    return { tone: 'live', text: queue ? `${queue} · ${phaseText}` : phaseText, sub }
  }
  if (i.tftActive && i.tftLobbyState && i.tftLobbyState !== 'Frontend') {
    return { tone: 'live', text: `云顶 · ${TFT_LOBBY_TEXT[i.tftLobbyState] ?? i.tftLobbyState}`, sub: '' }
  }
  if (i.lcuConnected || i.tftActive) return { tone: 'idle', text: '在主界面', sub: '开房间后自动切到对应页面' }
  return { tone: 'off', text: '游戏没开', sub: '点左上角 HARU 启动 WeGame' }
}
