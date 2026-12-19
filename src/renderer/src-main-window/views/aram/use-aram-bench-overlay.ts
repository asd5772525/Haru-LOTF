/**
 * 1.6.46：大乱斗 / 海克斯大乱斗选人时，把「我的英雄 + 替补席」按掌盟胜率排好写给置顶小窗；
 * 离开选人就清空，小窗回到原来的内容。排序逻辑见 @shared/haru/aram-bench-overlay
 */
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { championIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { type AramOverlayBench, rankAramBench } from '@shared/haru/aram-bench-overlay'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { type Ref, shallowRef, watch } from 'vue'

export function useAramBenchOverlay(active: Ref<boolean>, myChampionId: Ref<number>) {
  const lcs = useLeagueClientStore()
  const ipc = useInstance(AkariIpcRenderer)
  const wm = useInstance(WindowManagerRenderer)
  const tows = useTftOverlayWindowStore()
  const resources = useGameResourceProvider()

  const rank = shallowRef<AramHeroRank | null>(null)
  let loading = false
  const loadRank = async () => {
    if (rank.value || loading) return
    loading = true
    try {
      rank.value = await ipc.call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
    } catch {
      // 没数据就只显示英雄，不排序
    } finally {
      loading = false
    }
  }

  let lastKey = ''
  watch(
    () =>
      [
        active.value,
        myChampionId.value,
        (lcs.champSelect.session?.benchChampions ?? []).map((c) => c.championId).join(','),
        rank.value
      ] as const,
    ([on, my, benchKey]) => {
      if (!on) {
        lastKey = ''
        if (tows.settings.aramBench) void wm.tftOverlayWindow.setAramBench(null)
        return
      }
      void loadRank()
      const key = `${my}|${benchKey}|${rank.value?.statDate ?? ''}`
      if (key === lastKey) return
      lastKey = key
      const bench = benchKey ? benchKey.split(',').map(Number) : []
      const { rows, total } = rankAramBench({
        myChampionId: my,
        benchChampionIds: bench,
        heroes: rank.value?.heroes ?? [],
        nameOf: (id) => lcs.gameData.championName(id),
        iconOf: (id) => resources.assets.resolve(championIconUri(id)) ?? null
      })
      const d = rank.value?.statDate ?? ''
      const snap: AramOverlayBench = {
        gameId: lcs.gameflow.session?.gameData?.gameId ?? null,
        statDate: /^\d{8}$/.test(d) ? `${d.slice(4, 6)}-${d.slice(6)}` : null,
        rows,
        total,
        at: Date.now()
      }
      void wm.tftOverlayWindow.setAramBench(snap)
    },
    { immediate: true }
  )
}
