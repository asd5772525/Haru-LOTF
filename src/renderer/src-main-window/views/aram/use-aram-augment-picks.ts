/**
 * 海克斯推荐（1.6.45：只有国服掌盟一个来源）。
 * 出装页「海克斯推荐」和对局置顶小窗用同一份排序：同品质 S→C，再按选取率。
 */
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { championIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  type AramOverlayAugments,
  type AugmentRecGroup,
  augmentRecGroups,
  pickAugmentsByTier
} from '@shared/haru/aram-build'
import { type Ref, computed } from 'vue'

import { type OpggContext, useOpgg } from '../opgg/context'

export function useAramAugmentPicks(
  targetChampionId: Ref<number | null>,
  /** 在 provideOpgg 的同一个组件里用时直接传进来（inject 拿不到自己 provide 的） */
  ctx?: OpggContext
) {
  const { championId, tencentAram, isLoading } = ctx ?? useOpgg()
  const lcs = useLeagueClientStore()
  const extra = useExtraAssetsStore()
  const resources = useGameResourceProvider()

  const synced = computed(
    () =>
      !!targetChampionId.value &&
      championId.value === targetChampionId.value &&
      tencentAram.value?.championId === targetChampionId.value
  )

  const nameOf = (id: number) =>
    extra.kiwiAugmentsMap?.[id]?.name_cn || lcs.gameData.augments?.[id]?.nameTRA || String(id)
  const iconOf = (id: number) => {
    const p = resources.augments.display(id)?.iconPath
    return p ? resources.assets.resolve(p) : null
  }

  /** 棱彩 / 黄金 / 白银 三组完整排序（出装页用） */
  const groups = computed<AugmentRecGroup[]>(() => {
    if (!synced.value) return []
    return augmentRecGroups(tencentAram.value?.augments ?? [], (id) => lcs.gameData.augments?.[id]?.rarity ?? null)
  })
  const total = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0))

  const loading = computed(() => !!targetChampionId.value && (isLoading.value || !synced.value) && !total.value)
  /** 掌盟有这个英雄的出装接口返回，但没有海克斯数据 */
  const empty = computed(() => !!targetChampionId.value && !loading.value && !total.value)

  const statDate = computed(() => {
    const d = tencentAram.value?.statDate ?? ''
    return /^\d{8}$/.test(d) ? `${d.slice(4, 6)}-${d.slice(6)}` : null
  })
  const stale = computed(() => !!tencentAram.value?.stale)
  /** 1.6.57：胜率数据所在版本（掌盟版本数据），没有时为 null */
  const patch = computed(() => (synced.value ? (tencentAram.value?.patch ?? null) : null))

  /** 置顶小窗快照：每个品质前 perRarity 个 */
  const snapshot = (gameId: number | null, perRarity = 4): AramOverlayAugments | null => {
    const id = targetChampionId.value
    if (!id || !total.value) return null
    const icon = resources.assets.resolve(championIconUri(id))
    return JSON.parse(
      JSON.stringify({
        championId: id,
        championName: lcs.gameData.championName(id),
        championIcon: icon,
        source: 'tencent',
        statDate: statDate.value,
        groups: pickAugmentsByTier(groups.value, { nameOf, iconOf, perRarity }),
        at: Date.now(),
        gameId
      })
    )
  }

  return { groups, total, loading, empty, statDate, stale, patch, nameOf, iconOf, snapshot }
}
