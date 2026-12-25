import { shouldAutoAcceptLcu } from '@shared/haru/accept-guard'
import { formatError } from '@shared/utils/errors'
import { comparer } from 'mobx'

import type { AutoGameflowActionController } from './action-controller'
import {
  AUTO_GAMEFLOW_PLAY_AGAIN_BUFFER_TIMEOUT,
  AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_BALLOT_TIMEOUT,
  AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_STATS_TIMEOUT,
  type AutoGameflowMainContext
} from './context'

export class AutoGameflowLobbyFlowController {
  constructor(
    private readonly _context: AutoGameflowMainContext,
    private readonly _actionController: AutoGameflowActionController
  ) {}

  private _readyCheckPollTimer: NodeJS.Timeout | null = null

  watch() {
    this._watchAutoAccept()
    this._watchReadyCheckPolling()
    this._watchAutoPlayAgain()
    this._watchAutoReconnect()
    this._watchPreEndOfGame()
  }

  /**
   * 兜底轮询：客户端（尤其国服云顶）偶尔漏推 ready-check / gameflow 事件，导致自动接受不触发。
   * 开启自动接受且已连接时，每秒直接查一次确认框：
   * - 写回状态（让正常的 reaction 也能工作）
   * - 若确认框正在进行且自己还没响应，直接安排接受（不依赖任何事件或 gameflow 阶段）
   * 另外每 3 秒对一次 gameflow 阶段与会话，漏推时把状态拉回正确值（顶栏阶段轨、云顶小窗也靠它）。
   */
  private _watchReadyCheckPolling() {
    const { leagueClient, logger, mobxUtils, settings, state } = this._context

    let ticks = 0
    let busy = false

    const stop = () => {
      if (this._readyCheckPollTimer) {
        clearInterval(this._readyCheckPollTimer)
        this._readyCheckPollTimer = null
      }
    }

    const syncGameflow = async () => {
      try {
        const { data: phase } = await leagueClient.api.gameflow.getPhase()
        if (phase && phase !== leagueClient.data.gameflow.phase) {
          logger.info(`Gameflow phase resynced by polling: ${leagueClient.data.gameflow.phase} -> ${phase}`)
          leagueClient.data.gameflow.setPhase(phase)
        }
        if (phase && phase !== 'None' && !leagueClient.data.gameflow.session) {
          const { data: session } = await leagueClient.api.gameflow.getSession()
          if (session) leagueClient.data.gameflow.setSession(session)
        }
      } catch {
        // ignore
      }
    }

    const poll = async () => {
      if (busy) return
      busy = true
      try {
        if (ticks++ % 3 === 0) {
          await syncGameflow()
        }

        let data: any = null
        try {
          data = (await leagueClient.api.matchmaking.getReadyCheck()).data ?? null
        } catch {
          data = null // 不在匹配中时接口返回 404
        }

        const cur = leagueClient.data.matchmaking.readyCheck
        if (!data) {
          if (cur) leagueClient.data.matchmaking.setReadyCheck(null)
          return
        }
        if (!cur || cur.state !== data.state || cur.playerResponse !== data.playerResponse) {
          leagueClient.data.matchmaking.setReadyCheck(data)
        }

        if (
          settings.autoAcceptEnabled &&
          data.state === 'InProgress' &&
          data.playerResponse === 'None' &&
          !this._actionController.isAutoAcceptBusy
        ) {
          const delay = settings.autoAcceptDelaySeconds * 1e3
          state.setAcceptAt(Date.now() + delay)
          this._actionController.startAutoAccept(delay)
          logger.info(
            `ReadyCheck found by polling! Will accept in ${settings.autoAcceptDelaySeconds} seconds`
          )
        }
      } finally {
        busy = false
      }
    }

    mobxUtils.reaction(
      () => settings.autoAcceptEnabled && leagueClient.state.connectionState === 'connected',
      (shouldPoll) => {
        stop()
        ticks = 0
        if (shouldPoll) {
          this._readyCheckPollTimer = setInterval(poll, 1000)
        }
      },
      { fireImmediately: true }
    )
  }

  private _watchAutoAccept() {
    const { leagueClient, logger, mobxUtils, settings, state } = this._context

    mobxUtils.reaction(
      // 同时看 gameflow 阶段和 ready-check 本身：国服云顶有时 phase 推送晚于 ready-check
      // 玩家自己点了接受 / 拒绝后（playerResponse 不再是 None）立刻变 false，取消排着的接受
      () =>
        shouldAutoAcceptLcu(
          leagueClient.data.gameflow.phase,
          leagueClient.data.matchmaking.readyCheck
        ),
      (inReadyCheck) => {
        if (!settings.autoAcceptEnabled) {
          return
        }

        if (inReadyCheck) {
          if (this._actionController.isAutoAcceptBusy) return
          const delay = settings.autoAcceptDelaySeconds * 1e3
          state.setAcceptAt(Date.now() + delay)
          this._actionController.startAutoAccept(delay)

          logger.info(`ReadyCheck! Will accept in ${settings.autoAcceptDelaySeconds} seconds`)
        } else {
          if (this._actionController.isAutoAcceptStarted) {
            logger.info(`Cancelled upcoming auto-accept - not in ReadyCheck phase`)
            this._actionController.cancelAutoAcceptTask()
          }
          state.clearAutoAccept()
        }
      },
      { fireImmediately: true }
    )

    mobxUtils.reaction(
      () => settings.autoAcceptEnabled,
      (enabled) => {
        if (!enabled) {
          this._actionController.cancelAutoAccept('normal')
        }
      },
      { fireImmediately: true }
    )

    leagueClient.events.on('/lol-matchmaking/v1/ready-check', (event) => {
      if (
        event.data &&
        (event.data.playerResponse === 'Declined' || event.data.playerResponse === 'Accepted')
      ) {
        this._actionController.cancelAutoAccept(event.data.playerResponse.toLowerCase())
      }
    })
  }

  private _watchAutoPlayAgain() {
    const { leagueClient, logger, mobxUtils, settings } = this._context

    // 1.6.56：记住自己在房间里的身份（进游戏后 lobby 会清空，所以只在有 lobby 时更新）
    mobxUtils.reaction(
      () => {
        const lobby = leagueClient.data.lobby.lobby
        if (!lobby) return null
        return !lobby.localMember.isLeader && lobby.members.length > 1
      },
      (member) => {
        if (member !== null) this._actionController.wasPartyMember = member
      },
      { fireImmediately: true }
    )

    mobxUtils.reaction(
      () => [leagueClient.data.gameflow.phase, settings.playAgainEnabled] as const,
      async ([phase, enabled]) => {
        if (
          !enabled ||
          (phase !== 'WaitingForStats' && phase !== 'PreEndOfGame' && phase !== 'EndOfGame')
        ) {
          this._actionController.cancelPlayAgain()
          return
        }

        // 如果停留在结算页面时间过长，将考虑返回
        if (phase === 'WaitingForStats' && enabled) {
          logger.info(
            `In WaitingForStats, waiting for ${AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_STATS_TIMEOUT} ms`
          )
          this._actionController.startPlayAgain(AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_STATS_TIMEOUT)
          return
        }

        // 在某些模式中，可能会出现仅有 PreEndOfGame 的情况，需要做一个计时器
        if (phase === 'PreEndOfGame' && enabled) {
          logger.info(
            `Waiting for ballot event ${AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_BALLOT_TIMEOUT} ms`
          )
          this._actionController.startPlayAgain(AUTO_GAMEFLOW_PLAY_AGAIN_WAIT_FOR_BALLOT_TIMEOUT)
          return
        }

        if (phase === 'EndOfGame' && enabled) {
          logger.info(`Will return to lobby in ${AUTO_GAMEFLOW_PLAY_AGAIN_BUFFER_TIMEOUT} ms`)
          this._actionController.startPlayAgain(AUTO_GAMEFLOW_PLAY_AGAIN_BUFFER_TIMEOUT)
          return
        }
      },
      { equals: comparer.shallow, fireImmediately: true }
    )
  }

  private _watchAutoReconnect() {
    const { leagueClient, logger, mobxUtils, settings } = this._context

    mobxUtils.reaction(
      () => [leagueClient.data.gameflow.phase, settings.autoReconnectEnabled] as const,
      ([phase, enabled]) => {
        if (phase === 'Reconnect' && enabled) {
          logger.info('Will attempt to reconnect in a short delay')
          this._actionController.scheduleReconnect(10000)
        } else {
          this._actionController.cancelReconnect()
        }
      }
    )
  }

  private _watchPreEndOfGame() {
    const { leagueClient, logger, settings } = this._context

    leagueClient.events.on('/lol-pre-end-of-game/v1/currentSequenceEvent', async (event) => {
      if (event.data) {
        // TODO: 暂时将 missions-celebration 合并到 play-again 逻辑设置下
        if (settings.playAgainEnabled && event.data.name === 'missions-celebration') {
          logger.info(
            'PreEndOfGame currentSequenceEvent: missions-celebration, attempting to complete'
          )
          try {
            await leagueClient.api.preEndOfGame.complete('missions-celebration')
          } catch (error) {
            logger.warn(`Failed to complete missions-celebration: ${formatError(error)}`)
          }
        }
      }
    })
  }
}
