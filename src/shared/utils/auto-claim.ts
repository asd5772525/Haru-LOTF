import type { Mission } from '@shared/types/league-client/missions'
import type { RewardsGrant } from '@shared/types/league-client/rewards'

/**
 * 自动领取只处理「没有选择」的奖励：可选数量 >= 奖励数量（与手动领取一样，未声明时按 1 个算），全部领走即可。
 * 需要从多个里挑一个的（比如自选皮肤）留给用户手动领，避免替用户做选择。
 */

export const GRANT_PENDING_STATUS = 'PENDING_SELECTION'
export const MISSION_SELECT_STATUS = 'SELECT_REWARDS'

export interface AutoClaimPlan<T> {
  item: T
  selections: string[]
}

export function planGrantClaims(grants: RewardsGrant[]): AutoClaimPlan<RewardsGrant>[] {
  const plans: AutoClaimPlan<RewardsGrant>[] = []
  for (const grant of grants) {
    if (grant?.info?.status !== GRANT_PENDING_STATUS) continue
    const rewards = grant.rewardGroup?.rewards ?? []
    if (!rewards.length) continue
    const max = grant.rewardGroup.selectionStrategyConfig?.maxSelectionsAllowed || 1
    if (max < rewards.length) continue
    plans.push({ item: grant, selections: rewards.map((r) => r.id) })
  }
  return plans
}

export function planMissionClaims(missions: Mission[]): AutoClaimPlan<Mission>[] {
  const plans: AutoClaimPlan<Mission>[] = []
  for (const mission of missions) {
    if (mission?.status !== MISSION_SELECT_STATUS) continue
    const rewards = mission.rewards ?? []
    const max = mission.rewardStrategy?.selectMaxGroupCount || 1
    if (rewards.length && max < rewards.length) continue
    // 无奖励的触发型任务也提交一次，客户端会接着发真正的奖励
    plans.push({ item: mission, selections: rewards.map((r) => r.rewardGroup) })
  }
  return plans
}

/** 有选择项、需要用户手动处理的数量 */
export function countManualChoices(grants: RewardsGrant[], missions: Mission[]) {
  const g = grants.filter((x) => x?.info?.status === GRANT_PENDING_STATUS).length
  const m = missions.filter((x) => x?.status === MISSION_SELECT_STATUS).length
  return g - planGrantClaims(grants).length + (m - planMissionClaims(missions).length)
}
