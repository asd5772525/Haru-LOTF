/**
 * 1.6.38：把推荐出装写进客户端装备页（LCU /lol-item-sets/v1/item-sets/{summonerId}/sets）。
 * 只替换 Haru 自己那一套（[Haru] 开头），用户自己的装备页原样保留。纯逻辑在 @shared/haru/item-sets。
 */
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { type AramBuildView, buildItemGroups } from '@shared/haru/aram-build'
import {
  type LcuItemSetsPayload,
  buildHaruItemSet,
  mergeHaruItemSet
} from '@shared/haru/item-sets'

import { restoreRecipe } from '../opgg/utils/recipe-restore'

export function useHaruItemSets() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const log = useInstance(LoggerRenderer)

  /** 返回写入的装备页标题；没数据 / 没连上返回 null；失败抛错 */
  const inject = async (championId: number, view: AramBuildView): Promise<string | null> => {
    const me = lcs.summoner.me
    if (!me?.summonerId || !championId) return null
    const set = buildHaruItemSet({
      championId,
      championName: lcs.gameData.championName(championId),
      groups: buildItemGroups(view),
      sourceLabel: view.source === 'tencent' ? '国服大乱斗' : 'OP.GG 大乱斗',
      mapItem: restoreRecipe
    })
    if (!set) return null
    const url = `/lol-item-sets/v1/item-sets/${me.summonerId}/sets`
    const { data } = await lc.httpClient.get<LcuItemSetsPayload>(url)
    const payload = mergeHaruItemSet(
      { ...(data ?? { itemSets: [] }), accountId: data?.accountId ?? me.accountId },
      set
    )
    await lc.httpClient.put(url, payload)
    log.info('haru-item-sets', `item set written: ${set.title}`)
    return set.title
  }

  return { inject }
}
