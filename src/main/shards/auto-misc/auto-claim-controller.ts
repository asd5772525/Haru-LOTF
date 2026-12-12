import { TimeoutTask } from '@main/utils/timer'
import { planGrantClaims, planMissionClaims } from '@shared/utils/auto-claim'

import type { AutoMiscMainContext } from './context'

const LOGIN_DELAY_MS = 8000
const END_OF_GAME_DELAY_MS = 6000

/**
 * 自动领取客户端里的奖励、任务奖励和活动通行证奖励。
 * 活动列表每次都从客户端实时读取，新活动不需要更新软件。
 * 只领「不需要选择」的，自选类留给用户在工具箱里手动挑。
 */
export class AutoMiscAutoClaimController {
  private _running = false
  private readonly _task = new TimeoutTask(() => void this.claimAll(true), {
    delay: LOGIN_DELAY_MS
  })

  constructor(private readonly _context: AutoMiscMainContext) {}

  watch() {
    const { leagueClient, mobxUtils, settings } = this._context

    // 登录完成（聊天就绪）后领一次
    mobxUtils.reaction(
      () => [!!leagueClient.data.chat.me, settings.autoClaimEnabled] as const,
      ([ready, enabled]) => {
        if (ready && enabled) {
          this._task.start({ delay: LOGIN_DELAY_MS })
        } else {
          this._task.cancel()
        }
      },
      { fireImmediately: true }
    )

    // 每局结束后再领一次
    mobxUtils.reaction(
      () => leagueClient.data.gameflow.phase,
      (phase) => {
        if (phase === 'EndOfGame' && settings.autoClaimEnabled) {
          this._task.start({ delay: END_OF_GAME_DELAY_MS })
        }
      }
    )
  }

  async claimAll(automated = false) {
    const { leagueClient, logger, state } = this._context
    if (this._running || !leagueClient.state.isConnected) return
    this._running = true

    const claimed: string[] = []
    let manual = 0
    const errors: string[] = []

    try {
      // 1. 客户端奖励
      try {
        const { data } = await leagueClient.api.rewards.getGrants('PENDING_SELECTION')
        const plans = planGrantClaims(data)
        manual += data.length - plans.length
        for (const { item, selections } of plans) {
          await leagueClient.api.rewards.postGrantSelection(item.info.id, {
            grantId: item.info.id,
            rewardGroupId: item.rewardGroup.id,
            selections
          })
          claimed.push(item.rewardGroup.localizations?.title || '奖励')
        }
      } catch (e: any) {
        errors.push(`奖励：${e?.message ?? e}`)
      }

      // 2. 任务奖励
      try {
        const { data } = await leagueClient.api.missions.getMissions()
        const pending = data.filter((m) => m.status === 'SELECT_REWARDS')
        const plans = planMissionClaims(pending)
        manual += pending.length - plans.length
        for (const { item, selections } of plans) {
          await leagueClient.api.missions.putPlayerMission(item.id, { rewardGroups: selections })
          if (selections.length) {
            claimed.push(item.rewards.map((r) => r.description).join('、') || '任务奖励')
          }
        }
      } catch (e: any) {
        errors.push(`任务：${e?.message ?? e}`)
      }

      // 3. 活动通行证（实时读取当前所有活动）
      try {
        const { data } = await leagueClient.api.eventHub.getEvents()
        for (const ev of data.filter((e) => e.eventInfo?.unclaimedRewardCount)) {
          await leagueClient.api.eventHub.postRewardTrackClaimAll(ev.eventId)
          claimed.push(`${ev.eventInfo.eventName}（${ev.eventInfo.unclaimedRewardCount} 项）`)
        }
      } catch (e: any) {
        errors.push(`活动：${e?.message ?? e}`)
      }
    } finally {
      this._running = false
    }

    state.setLastAutoClaim({ at: Date.now(), claimed, manual, errors, automated })
    if (claimed.length) logger.info(`自动领取：${claimed.join('，')}`)
    if (errors.length) logger.warn(`自动领取部分失败：${errors.join('；')}`)
    return state.lastAutoClaim
  }
}
