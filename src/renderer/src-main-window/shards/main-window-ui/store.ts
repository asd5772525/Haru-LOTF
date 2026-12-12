import { defineStore } from 'pinia'
import { ref, shallowReactive } from 'vue'

export const useMainWindowUiStore = defineStore('shard:main-window-ui-renderer', () => {
  const frontendSettings = shallowReactive({
    useProfileSkinAsBackground: false,
    sidebarCollapsed: true,
    /** 列表密度：comfortable 舒适 / compact 紧凑（影响阵容列表行距和头像大小） */
    listDensity: 'comfortable' as 'comfortable' | 'compact',
    showTestPage: false
  })

  const backgroundSkinUrl = ref<string | null>(null)
  const tabBackgroundSkinUrl = ref<string | null>(null)

  return {
    frontendSettings,
    backgroundSkinUrl,
    tabBackgroundSkinUrl
  }
})
