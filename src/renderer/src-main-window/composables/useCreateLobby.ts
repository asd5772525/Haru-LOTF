/**
 * 1.6.92：建房统一入口。云顶队列 + 云顶独立客户端开着 → 走云顶的小队接口（主进程 tft-client）；
 * 其他照旧走英雄联盟客户端 /lol-lobby/v2/lobby。
 */
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { type TftCreateLobbyResult, lobbyRouteFor } from '@shared/haru/tft-party'

import { useTftClientStatus } from './useTftClientStatus'

export function useCreateLobby() {
  const ipc = useInstance(AkariIpcRenderer)
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const { status } = useTftClientStatus()

  const isTftQueue = (queueId: number, gameMode?: string) => {
    if (gameMode) return gameMode === 'TFT'
    const q = lcs.gameData.queues?.[queueId]
    return !!q && (/TFT/i.test(q.gameSelectModeGroup ?? '') || /云顶/.test(q.name ?? ''))
  }

  /** 失败时抛 Error（message 是给人看的原因） */
  const create = async (queueId: number, gameMode?: string): Promise<'tft' | 'lcu'> => {
    const tftRunning = !!(status.value?.processRunning || status.value?.clientActive)
    const route = lobbyRouteFor(
      { gameMode: isTftQueue(queueId, gameMode) ? 'TFT' : gameMode },
      tftRunning
    )
    if (route === 'tft') {
      const r = await ipc.call<TftCreateLobbyResult>(TFT_CLIENT_NAMESPACE, 'createLobby', queueId)
      if (!r?.ok) throw new Error(`云顶客户端：${r?.reason ?? '建房失败'}`)
      return 'tft'
    }
    await lc.api.lobby.createQueueLobby(queueId)
    return 'lcu'
  }

  return { create, isTftQueue }
}
