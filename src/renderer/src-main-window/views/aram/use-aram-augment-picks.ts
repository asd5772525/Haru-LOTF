/**
 * 1.6.38：当前英雄的推荐海克斯（选人页卡片和对局置顶小窗共用）。
 * 数据 = 出装区已加载的强化排行（国服掌盟优先，没有再用 OP.GG）。
 */
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { championIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { type AramOverlayAugments, type AugmentPickGroup, pickAugmentsByTier } from '@shared/haru/aram-build'
import { type Ref, computed } from 'vue'

import { type OpggContext, useOpgg } from '../opgg/context'

export function useAramAugmentPicks(
  targetChampionId: Ref<number | null>,
  perRarity = 4,
  /** 在 provideOpgg 的同一个组件里用时直接传进来（inject 拿不到自己 provide 的） */
  ctx?: OpggContext
) {
  const { championId, kiwiAugments, kiwiAugmentsSource, kiwiAugmentsStatDate, isLoading } = ctx ?? useOpgg()
  const lcs = useLeagueClientStore()
  const extra = useExtraAssetsStore()
  const resources = useGameResourceProvider()

  const synced = computed(() => !!targetChampionId.value && championId.value === targetChampionId.value)

  const nameOf = (id: number) =>
    extra.kiwiAugmentsMap?.[id]?.name_cn || lcs.gameData.augments?.[id]?.nameTRA || String(id)
  const iconOf = (id: number) => {
    const p = resources.augments.display(id)?.iconPath
    return p ? resources.assets.resolve(p) : null
  }

  const groups = computed<AugmentPickGroup[]>(() => {
    if (!synced.value) return []
    const data = (kiwiAugments.value?.data ?? []) as { id: number; tier: number; popular?: number }[]
    return pickAugmentsByTier(data, {
      rarityOf: (id) => lcs.gameData.augments?.[id]?.rarity ?? null,
      nameOf,
      iconOf,
      perRarity
    })
  })

  const loading = computed(() => !!targetChampionId.value && (isLoading.value || !synced.value) && !groups.value.length)

  const statDate = computed(() => {
    const d = (kiwiAugmentsStatDate.value ?? '').split('|')[0]
    return /^\d{8}$/.test(d) ? `${d.slice(4, 6)}-${d.slice(6)}` : null
  })

  /** 置顶小窗快照 */
  const snapshot = (gameId: number | null): AramOverlayAugments | null => {
    const id = targetChampionId.value
    if (!id || !groups.value.length) return null
    const icon = resources.assets.resolve(championIconUri(id))
    return JSON.parse(
      JSON.stringify({
        championId: id,
        championName: lcs.gameData.championName(id),
        championIcon: icon,
        source: kiwiAugmentsSource.value ?? null,
        statDate: statDate.value,
        groups: groups.value,
        at: Date.now(),
        gameId
      })
    )
  }

  return { groups, loading, source: kiwiAugmentsSource, statDate, snapshot }
}
