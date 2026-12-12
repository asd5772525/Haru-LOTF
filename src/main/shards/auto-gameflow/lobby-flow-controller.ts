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
   * 兜底轮询：客户端更新后偶尔不推送 ready-check / gameflow 事件，导致自动接受不触发。
   * 开启自动接受且已连接、不在选人/对局中时，每秒主动查一次确认框状态并写回状态。
   */
  private _watchReadyCheckPolling() {
    const { leagueClient, mobxUtils, settings } = this._context

    const stop = () => {
      if (this._readyCheckPollTimer) {
        clearInterval(this._readyCheckPollTimer)
        this._readyCheckPollTimer = null
      }
    }

    const poll = async () => {
      try {
        const { data } = await leagueClient.api.matchmaking.getReadyCheck()
        const cur = leagueClient.data.matchmaking.readyCheck
        if (!cur || cur.state !== data?.state || cur.playerResponse !== data?.playerResponse) {
          leagueClient.data.matchmaking.setReadyCheck(data ?? null)
        }
      } catch {
        // 不在匹配中时接口返回 404：清掉残留的确认框状态
        if (leagueClient.data.matchmaking.readyCheck) {
          leagueClient.data.matchmaking.setReadyCheck(null)
        }
      }
    }

    mobxUtils.reaction(
      () =>
        settings.autoAcceptEnabled &&
        leagueClient.state.connectionState === 'connected' &&
        leagueClient.data.gameflow.phase !== 'ChampSelect' &&
        leagueClient.data.gameflow.phase !== 'InProgress',
      (shouldPoll) => {
        stop()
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
      () =>
        leagueClient.data.gameflow.phase === 'ReadyCheck' ||
        (leagueClient.data.matchmaking.readyCheck?.state === 'InProgress' &&
          leagueClient.data.matchmaking.readyCheck?.playerResponse === 'None'),
      (inReadyCheck) => {
        if (!settings.autoAcceptEnabled) {
          return
        }

        if (inReadyCheck) {
          if (this._actionController.isAutoAcceptStarted) return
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
