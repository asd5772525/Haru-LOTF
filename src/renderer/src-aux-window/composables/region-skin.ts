/**
 * 1.6.85：大厅助手跟随指挥台当前城邦换样式。
 * 城邦由主窗口算好写进大厅助手的设置（region），这里只读：主题色 + 分层素材（核心、物件）。
 * 素材按城邦懒加载，和指挥台共用同一份文件。
 */
import { useAuxWindowStore } from '@renderer-shared/shards/window-manager/store'
import { REGION_THEMES, type RegionKey, isRegionKey } from '@shared/haru/hub-regions'
import { computed, shallowRef, watch } from 'vue'

import { regionEmblem } from '@main-window/components/region/emblems'
import { type HubLayerSet, loadHubLayers } from '@main-window/views/hub/layers'

const layers = shallowRef<HubLayerSet | null>(null)
let started = false

export function useAuxRegion() {
  const aws = useAuxWindowStore()
  const key = computed<RegionKey>(() =>
    isRegionKey(aws.settings.region) ? aws.settings.region : 'runeterra'
  )
  const theme = computed(() => REGION_THEMES[key.value])
  if (!started) {
    started = true
    watch(
      key,
      async (k) => {
        const l = await loadHubLayers(k)
        if (k === key.value) layers.value = l
      },
      { immediate: true }
    )
  }
  const vars = computed(() => {
    const p = theme.value.palette
    return {
      '--rg-accent': p.accent,
      '--rg-accent2': p.accent2,
      '--rg-ink': p.ink,
      '--rg-sky1': p.sky[0],
      '--rg-sky2': p.sky[1],
      '--rg-bg': layers.value?.bg ? `url("${layers.value.bg}")` : 'none'
    }
  })
  const emblem = computed(() => regionEmblem(key.value))
  return { key, theme, layers, vars, emblem }
}
