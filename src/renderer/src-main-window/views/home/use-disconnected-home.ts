import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'

import { nextBrowsingOffline, shouldShowDisconnectedHome } from './disconnected-home'

/** 这次运行里用户已经主动去看离线内容（不存盘，重开软件又先看到默认页） */
const browsingOffline = ref(false)

/** 1.6.82：默认页此刻是否盖在主内容上（顶栏据此不高亮任何导航，默认页独立于大乱斗 / 云顶） */
export const disconnectedHomeVisible = ref(false)

/** 离线入口 / 顶栏世界按钮：收起默认页，显示正常页面 */
export function browseOffline() {
  browsingOffline.value = true
}

/** 回到默认页（1.6.60：顶栏 HARU 图标「回首页」用） */
export function showDisconnectedHomeAgain() {
  browsingOffline.value = false
}

/**
 * App.vue 用：两个客户端都没连上、停在两个世界之一、用户也没主动去看离线内容时，
 * 用默认页盖住主内容区。任一客户端连上立刻收起，交给原来的页面和对局世界自动切换。
 */
export function useDisconnectedHomeGate() {
  const lcs = useLeagueClientStore()
  const route = useRoute()
  const { status, known } = useTftClientStatus()

  const anyConnected = computed(() => lcs.isConnected || !!status.value?.clientActive)

  watch(anyConnected, (now, was) => {
    browsingOffline.value = nextBrowsingOffline(browsingOffline.value, now, !!was)
  })

  const visible = computed(() =>
    shouldShowDisconnectedHome({
      lcuConnected: lcs.isConnected,
      tftActive: !!status.value?.clientActive,
      tftKnown: known.value,
      routeName: route.name as string | undefined,
      browsingOffline: browsingOffline.value
    })
  )
  watch(visible, (v) => (disconnectedHomeVisible.value = v), { immediate: true })
  return visible
}
