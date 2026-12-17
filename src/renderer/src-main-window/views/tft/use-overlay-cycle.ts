import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { type OverlayLineup, buildOverlayLineup } from '@shared/tft/lineup-insights'
import { buildTeamCodeFromIds } from '@shared/tft/team-code'
import type { TftLineup } from '@shared/tft/tencent-data'
import { watchDebounced } from '@vueuse/core'
import { watch } from 'vue'

import { useFavorites } from './use-favorites'
import { compressImage, dataUrlToBlob, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const heroesOnly = (id: string, name: string, heroIds: string[], quality = '') =>
  ({
    id,
    name,
    quality,
    heroes: heroIds.map((heroId) => ({ heroId, equipment: [], star: 1, location: '' })),
    coreHeroIds: [],
    earlyHeroes: [],
    midHeroes: [],
    needLevel: null,
    dTimeInfo: ''
  }) as unknown as TftLineup

/**
 * 小窗快捷键切换阵容（Alt+Shift+← / →）：把「收藏 + 我的阵容」做成快照列表交给主进程，
 * 快捷键在主进程里直接切（主窗口关着也能用）。我的阵容的图片太大不放进列表，
 * 切到时主窗口在的话再补上图片。必须在 NMessageProvider 内调用（阵容码要用）。
 */
export function useOverlayCycleSync() {
  const wm = useInstance(WindowManagerRenderer)
  const store = useTftOverlayWindowStore()
  const { snapshots } = useFavorites()
  const mine = useMyLineups()
  const { lineups, chessById, equipByKey, teamPlanner } = useTftData()
  useTeamCode() // 连上客户端时自动取阵容规划器英雄表

  void mine.ensureLoaded()

  const codeOf = (ids: string[]) => {
    if (!teamPlanner.value || !ids.length) return undefined
    try {
      const r = buildTeamCodeFromIds(ids, teamPlanner.value)
      return r.matched.length ? r.code : undefined
    } catch {
      return undefined
    }
  }

  const build = (): OverlayLineup[] => {
    const out: OverlayLineup[] = []
    const seen = new Set<string>()
    for (const f of snapshots.values()) {
      if (seen.has(f.name)) continue
      seen.add(f.name)
      const full = lineups.value.find((l) => l.name === f.name)
      const src = full ?? heroesOnly(`fav:${f.name}`, f.name, f.heroIds, f.quality)
      const ids = src.heroes.map((h) => h.heroId)
      out.push({
        ...buildOverlayLineup(src, chessById.value, equipByKey.value),
        code: codeOf(ids),
        cycleKind: 'fav'
      })
    }
    for (const m of mine.list.value) {
      const name = m.name || '我的阵容'
      if (seen.has(name)) continue
      seen.add(name)
      out.push({
        ...buildOverlayLineup(heroesOnly(`mine:${m.id}`, name, m.heroIds), chessById.value, equipByKey.value),
        code: m.code || undefined,
        cycleKind: 'mine'
      })
    }
    return out
  }

  watchDebounced(
    () => [snapshots.size, [...snapshots.keys()].join('|'), mine.list.value, lineups.value, chessById.value, teamPlanner.value],
    () => {
      const next = build()
      const sig = (l: OverlayLineup[]) => l.map((x) => `${x.name}|${x.code ?? ''}|${x.heroes.length}`).join(';')
      if (sig(next) === sig(store.settings.cycle ?? [])) return
      void wm.tftOverlayWindow.setCycle(next)
    },
    { debounce: 1500, immediate: true }
  )

  // 快捷键切到「我的阵容」时补上图片（列表里不带图）
  watch(
    () => store.settings.lineup,
    async (l) => {
      if (!l?.cycledAt || l.cycleKind !== 'mine' || l.images?.length) return
      const m = mine.list.value.find((x) => (x.name || '我的阵容') === l.name)
      if (!m?.images.length) return
      const small: string[] = []
      for (const src of m.images.slice(0, 2)) {
        try {
          small.push(src.startsWith('data:') ? await compressImage(dataUrlToBlob(src), 1600, 0.85) : src)
        } catch {
          small.push(src)
        }
      }
      if (store.settings.lineup?.name !== l.name) return
      await wm.tftOverlayWindow.setLineup({ ...store.settings.lineup!, images: small })
    }
  )
}
