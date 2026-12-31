/**
 * 1.6.92：云顶独立客户端建房。
 * 18.6 起云顶在独立客户端（虚幻引擎）里，英雄联盟客户端的 /lol-lobby 建云顶房会 400。
 * 独立客户端自己不开本机接口，选模式是直接请求大区服务（SGP / league edge）的小队接口：
 *   GET /parties-ledge/v1/players/{puuid}                 → 找 partyProduct = tft 的小队
 *   PUT /parties-ledge/v1/parties/{partyId}/gamemode       → 选队列（= 建好对应模式的房间）
 * 鉴权 Bearer <league-session-token>，地址和令牌都从英雄联盟客户端取（和云顶自动接受同一套）。
 * 参考开源项目 TFT-Hextech-Helper（src-backend/lcu/TftSgpApi.ts）的接口用法。
 * 只选模式，不开始排队；不记令牌、puuid、partyId。
 */

export interface TftPartyRef {
  partyId: string
  platformId: string
}

/** 从 players 接口里挑出云顶小队（每个玩家同时有 lol 和 tft 两个小队） */
export function pickTftParty(data: unknown): TftPartyRef | null {
  const parties = (data as { parties?: unknown[] } | null)?.parties
  if (!Array.isArray(parties)) return null
  for (const p of parties) {
    const r = p as { partyProduct?: string; partyId?: string; platformId?: string } | null
    if (r && r.partyProduct === 'tft' && r.partyId && r.platformId) {
      return { partyId: String(r.partyId), platformId: String(r.platformId) }
    }
  }
  return null
}

/** 队列配置里的人数上限（匹配 8、排位 5、发条鸟 1）；读不到按 8 */
export function maxPartySizeOf(queue: unknown): number {
  const n = Number(
    (queue as { maximumParticipantListSize?: unknown } | null)?.maximumParticipantListSize
  )
  return Number.isInteger(n) && n > 0 ? Math.min(n, 8) : 8
}

export function gameModeBody(queueId: number, maxPartySize: number) {
  return { queueId, maxPartySize, gameCustomization: {}, gameType: '' }
}

export const tftPartyPaths = {
  players: (puuid: string) => `/parties-ledge/v1/players/${encodeURIComponent(puuid)}`,
  gameMode: (partyId: string) => `/parties-ledge/v1/parties/${encodeURIComponent(partyId)}/gamemode`
}

/** 服务端错误转成一句话（不带令牌等） */
export function sgpErrorText(status: number | undefined, data: unknown): string {
  const d = data as { errorCode?: string; message?: string } | null
  const detail =
    d && typeof d === 'object' ? [d.errorCode, d.message].filter(Boolean).join(' ') : ''
  return `${status ?? '无响应'}${detail ? ` ${detail}` : ''}`.slice(0, 160)
}

/** 走哪边建房：云顶队列 + 云顶独立客户端开着 → 云顶；其他都走英雄联盟客户端（原逻辑） */
export function lobbyRouteFor(
  queue: { gameMode?: string } | null | undefined,
  tftClientRunning: boolean
): 'tft' | 'lcu' {
  return queue?.gameMode === 'TFT' && tftClientRunning ? 'tft' : 'lcu'
}

export interface TftCreateLobbyResult {
  ok: boolean
  /** 失败原因（中文一句话） */
  reason?: string
}
