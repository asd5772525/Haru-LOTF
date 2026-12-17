import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { TeamCodeError, buildTeamCodeFromIds } from '@shared/tft/team-code'
import { useMessage } from 'naive-ui'
import { watch } from 'vue'

import { useTftData } from './use-tft-data'

/** 生成并复制阵容码；需要客户端的 Team Planner 英雄表 */
export function useTeamCode() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const message = useMessage()
  const { teamPlanner, loadTeamPlanner } = useTftData()

  const ensureTeamPlanner = async () => {
    if (teamPlanner.value) return teamPlanner.value
    if (!lcs.isConnected) return null
    await loadTeamPlanner(() => lc.api.gameData.getTftTeamPlannerChampions())
    return teamPlanner.value
  }

  watch(
    () => lcs.isConnected,
    (connected) => {
      if (connected && !teamPlanner.value) {
        void ensureTeamPlanner()
      }
    },
    { immediate: true }
  )

  /** quiet：成功时不弹全局通知（由按钮自己显示「已复制 ✓」），失败仍提示 */
  const copyTeamCode = async (heroIds: string[], opts: { quiet?: boolean } = {}) => {
    const data = await ensureTeamPlanner()
    if (!data) {
      message.warning('需要先连接游戏客户端，才能生成和当前版本一致的阵容码')
      return null
    }
    try {
      const result = buildTeamCodeFromIds(heroIds, data)
      if (result.matched.length === 0) {
        message.warning('客户端里找不到这些英雄，可能资料库和客户端赛季不一致')
        return null
      }
      await navigator.clipboard.writeText(result.code)
      const tail = result.missing.length ? `，有 ${result.missing.length} 个英雄未匹配已跳过` : ''
      if (opts.quiet) {
        if (result.missing.length) message.info(`有 ${result.missing.length} 个英雄未匹配，已跳过`)
        return result
      }
      message.success(
        `阵容码已复制（${result.matched.length} 个英雄${tail}）。在云顶阵容规划器里粘贴即可开启拿牌提醒`
      )
      return result
    } catch (err) {
      message.warning(err instanceof TeamCodeError ? err.message : `生成失败：${String(err)}`)
      return null
    }
  }

  /** 给 CopyButton 用：成功返回 true，失败返回 null */
  const copyQuiet = async (heroIds: string[]) =>
    (await copyTeamCode(heroIds, { quiet: true })) ? true : null

  return { copyTeamCode, copyQuiet, ensureTeamPlanner, teamPlanner, lcs }
}
