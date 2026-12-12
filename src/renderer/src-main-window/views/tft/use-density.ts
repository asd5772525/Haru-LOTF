import { computed } from 'vue'

import { useMainWindowUiStore } from '@main-window/shards/main-window-ui/store'

/** 列表密度（设置 → 基础 → 列表密度） */
export function useDensity() {
  const mui = useMainWindowUiStore()
  const compact = computed(() => mui.frontendSettings.listDensity === 'compact')
  /** 按密度缩放头像尺寸 */
  const avatar = (comfortable: number) =>
    compact.value ? Math.round(comfortable * 0.8) : comfortable
  return { compact, avatar }
}
