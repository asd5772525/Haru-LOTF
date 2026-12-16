import { type Freshness, lineupFreshness, parseCstTime } from '@shared/tft/lineup-freshness'
import { useLocalStorage, useNow } from '@vueuse/core'
import { computed } from 'vue'

import { useTftPatch } from './use-tft-patch'

/** 「隐藏可能过期」开关（阵容页、按英雄选共用） */
export const hideStaleLineups = useLocalStorage('haru-hide-stale-lineups-v1', false)

/** 阵容来源时间 + 是否可能过期（以云顶版本上线时间为界，或超过 14 天） */
export function useLineupFreshness() {
  const { result } = useTftPatch()
  const now = useNow({ interval: 60_000 })
  const patchStartAt = computed(() => {
    const p = result.value?.patch
    if (!p) return null
    return p.releaseAt ?? parseCstTime(p.publishedAt)
  })
  const patchVersion = computed(() => result.value?.patch?.version ?? null)
  const freshness = (at: string | number | null | undefined): Freshness =>
    lineupFreshness(at, {
      patchStartAt: patchStartAt.value,
      patchVersion: patchVersion.value,
      now: now.value.getTime()
    })
  return { freshness, patchStartAt, patchVersion, hideStaleLineups }
}
