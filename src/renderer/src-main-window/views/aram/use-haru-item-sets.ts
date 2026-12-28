/**
 * 1.6.38：把推荐出装写进客户端装备页（LCU /lol-item-sets/v1/item-sets/{summonerId}/sets）。
 * 只替换 Haru 自己的装备页（[Haru] 开头），用户自己的装备页原样保留。纯逻辑在 @shared/haru/item-sets。
 * 1.6.40：一次写多套（每个流派一套，最多 N 套），关联当前模式的地图，装备 id 按地图换成买得到的那个。
 */
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource/context'
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { type AramBuildView, buildItemGroups } from '@shared/haru/aram-build'
import { planTags } from '@shared/haru/game-hint'
import { normalizeItemForMap } from '@shared/haru/item-map'
import {
  type LcuItemSet,
  type LcuItemSetsPayload,
  buildHaruItemSet,
  clampItemSetLimit,
  haruAssociatedMaps,
  haruItemSetSortrank,
  mergeHaruItemSets,
  uniqueTitles
} from '@shared/haru/item-sets'

export interface InjectOptions {
  /** 关联地图（12 嚎哭深渊 / 11 召唤师峡谷…）；null = 不限 */
  mapId: number | null
  /** 「国服掌盟」「OP.GG 无限火力」，写在第一组的标题里 */
  sourceLabel: string
  /** 最多几套 */
  limit: number
}

export function useHaruItemSets() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const log = useInstance(LoggerRenderer)
  const wm = useInstance(WindowManagerRenderer)
  const resources = useGameResourceProvider()

  /** 返回写入的装备页标题列表；没数据 / 没连上返回 []；失败抛错 */
  const inject = async (
    championId: number,
    views: AramBuildView[],
    opts: InjectOptions
  ): Promise<string[]> => {
    const me = lcs.summoner.me
    if (!me?.summonerId || !championId || !views.length) return []
    const championName = lcs.gameData.championName(championId)
    const limit = clampItemSetLimit(opts.limit)
    const picked = views.slice(0, limit)
    // 1.6.77：和第一套类型不同的流派标成「邪修」（装备页标题和对局卡片都带上）
    const tags = planTags(picked.map((v) => v.variant?.kind))
    const labels = uniqueTitles(
      picked.map((v, i) => {
        const l = v.variant?.label ?? opts.sourceLabel
        return tags[i].offMeta ? `邪修 · ${l}` : l
      })
    )
    const sets: LcuItemSet[] = []
    picked.forEach((view, i) => {
      const groups = buildItemGroups(view)
      if (groups.length)
        groups[0] = { ...groups[0], title: `${groups[0].title} · ${opts.sourceLabel}` }
      const set = buildHaruItemSet({
        championId,
        championName,
        groups,
        sourceLabel: labels[i],
        mapItem: (id) => normalizeItemForMap(id, opts.mapId),
        uidSuffix: String(i + 1),
        // 1.6.44：大乱斗类地图 12 / 14 都关联；sortrank 降序，第一套最大（默认显示推荐流派）
        associatedMaps: haruAssociatedMaps(opts.mapId),
        sortrank: haruItemSetSortrank(i)
      })
      if (set) sets.push(set)
    })
    if (!sets.length) return []
    const url = `/lol-item-sets/v1/item-sets/${me.summonerId}/sets`
    const { data } = await lc.httpClient.get<LcuItemSetsPayload>(url)
    const payload = mergeHaruItemSets(
      { ...(data ?? { itemSets: [] }), accountId: data?.accountId ?? me.accountId },
      sets
    )
    await lc.httpClient.put(url, payload)
    // 1.6.76：出装发给对局内提示卡片（开局在泉水和阵亡时提示下一件买什么）
    // 1.6.77：写入的几套都发过去，卡片跟着已买最多的那套走
    try {
      const plans = picked.map((v, i) => {
        const ids = [
          v.shoes?.id,
          ...v.core.map((c) => c.id),
          ...v.late.slice(0, 2).map((l) => l.id)
        ]
          .filter((id): id is number => !!id)
          .map((id) => normalizeItemForMap(id, opts.mapId))
        return {
          tag: tags[i].tag,
          label: v.variant?.label ?? opts.sourceLabel,
          offMeta: tags[i].offMeta,
          items: [...new Set(ids)].slice(0, 6).map((id) => {
            const it = lcs.gameData.items[id]
            return {
              id,
              name: it?.name ?? `#${id}`,
              icon: (it?.iconPath && resources.assets.resolve(it.iconPath)) || undefined
            }
          })
        }
      })
      void wm.gameHintWindow.setItemPlan({ championId, plans: plans.filter((p) => p.items.length) })
    } catch {
      // 提示卡片拿不到出装不影响装备页
    }
    const titles = sets.map((s) => s.title)
    log.info(
      'haru-item-sets',
      `item sets written (map ${opts.mapId ?? 'any'}): ${titles.join(' | ')}`
    )
    return titles
  }

  return { inject }
}
