import { TimeoutTask } from '@main/utils/timer'
import { LCU_ACCEPT_COOLDOWN_MS, inCooldown } from '@shared/haru/accept-guard'
import { formatError } from '@shared/utils/errors'

import type { AutoGameflowMainContext } from './context'

export const PLAY_AGAIN_MEMBER_WAIT_MS = 3000

export class AutoGameflowActionController {
  private readonly _autoAcceptTask = new TimeoutTask(this._acceptMatch.bind(this))
  private readonly _playAgainTask = new TimeoutTask(this._playAgain.bind(this))
  private readonly _reconnectTask = new TimeoutTask(this._reconnect.bind(this))

  constructor(private readonly _context: AutoGameflowMainContext) {}

  private _lastAcceptAt = 0

  /** 1.6.56：上一局是组队里的队员（不是房主）——再来一局时先等房主回房，避免各自建房 */
  wasPartyMember = false

  get isAutoAcceptStarted() {
    return this._autoAcceptTask.isStarted
  }

  /** 已经排上接受，或者刚接受过（客户端还没把 playerResponse 推过来）——不要再排一次 */
  get isAutoAcceptBusy() {
    return (
      this._autoAcceptTask.isStarted ||
      inCooldown(this._lastAcceptAt, Date.now(), LCU_ACCEPT_COOLDOWN_MS)
    )
  }

  startAutoAccept(delay: number) {
    this._autoAcceptTask.start({ delay })
  }

  cancelAutoAcceptTask() {
    this._autoAcceptTask.cancel()
  }

  cancelAutoAccept(reason?: string) {
    const { logger, state } = this._context

    if (state.willAcceptAt > 0) {
      if (this._autoAcceptTask.isStarted) {
        this._autoAcceptTask.cancel()
        if (reason === 'accepted') {
          logger.info(`Already accepted match`)
        } else if (reason === 'declined') {
          logger.info(`Already declined match`)
        } else {
          logger.info(`Auto-accept cancelled - ${reason || 'unknown reason'}`)
        }
      }
      state.clearAutoAccept()
    }
  }

  startPlayAgain(delay: number) {
    this._playAgainTask.start({ delay })
  }

  cancelPlayAgain() {
    this._playAgainTask.cancel()
  }

  scheduleReconnect(delay: number) {
    const { state } = this._context

    state.setReconnectAt(Date.now() + delay)
    this._reconnectTask.start({ delay })
  }

  cancelReconnect() {
    const { state } = this._context

    state.setReconnectAt(-1)
    this._reconnectTask.cancel()
  }

  private async _acceptMatch() {
    const { ipc, leagueClient, logger, namespace, settings, state } = this._context

    // 等待期间关掉了自动接受：不接
    if (!settings.autoAcceptEnabled) {
      state.clearAutoAccept()
      return
    }

    // 失败时重试几次：刚弹出确认框时客户端偶尔还没准备好接受
    let lastError: unknown = null
    for (let attempt = 0; attempt < 4; attempt++) {
      const rc = leagueClient.data.matchmaking.readyCheck
      if (rc && rc.playerResponse && rc.playerResponse !== 'None') {
        lastError = null
        break
      }
      try {
        await leagueClient.api.matchmaking.accept()
        this._lastAcceptAt = Date.now()
        lastError = null
        break
      } catch (error) {
        lastError = error
        logger.warn(`Failed to accept match (attempt ${attempt + 1})`, error)
        await new Promise((r) => setTimeout(r, 500))
      }
    }
    if (lastError) {
      ipc.sendEvent(namespace, 'error-accept-match', formatError(lastError))
    }
    state.clearAutoAccept()
  }

  private async _playAgain() {
    const { leagueClient, logger } = this._context

    try {
      if (this.wasPartyMember) {
        await new Promise((r) => setTimeout(r, PLAY_AGAIN_MEMBER_WAIT_MS))
        const phase = leagueClient.data.gameflow.phase
        if (phase !== 'EndOfGame' && phase !== 'PreEndOfGame' && phase !== 'WaitingForStats') {
          logger.info(`Play again skipped: already ${phase} (leader brought us back)`)
          return
        }
      }
      logger.info('Play again, returning to lobby')
      await leagueClient.api.lobby.playAgain()
    } catch (error) {
      logger.warn(`Failed to play again`, error)
    }
  }

  private async _reconnect() {
    const { leagueClient, logger, state } = this._context

    try {
      logger.info('Reconnect! Attempting to reconnect')
      await leagueClient.api.gameflow.reconnect()
    } catch (error) {
      logger.warn(`Failed to reconnect`, error)
    } finally {
      state.setReconnectAt(-1)
    }
  }
}
