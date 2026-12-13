import { useInstance } from '@renderer-shared/shards'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useMainWindowStore } from '@renderer-shared/shards/window-manager/store'
import { watch } from 'vue'
import { useRouter } from 'vue-router'

import { rememberWorld } from '@main-window/components/topbar/world'
import { useOpggStore } from '@main-window/shards/opgg/store'

/**
 * 选人阶段自动切到「海克斯大乱斗」页（选人时它就是一屏决策面板）。
 * 只在进入选人那一刻跳一次，之后用户切走不会被反复拉回。
 * 默认不弹出主窗口：主窗口在后台 / 最小化 / 托盘时只闪烁任务栏（flashInsteadOfShowInChampSelect）。
 */
export function useOpggAutoJump() {
  const lcs = useLeagueClientStore()
  const os = useOpggStore()
  const router = useRouter()
  const wm = useInstance(WindowManagerRenderer)
  const mws = useMainWindowStore()

  watch(
    () => lcs.gameflow.phase,
    (phase, prev) => {
      if (phase !== 'ChampSelect' || prev === 'ChampSelect') return
      if (!os.frontendSettings.autoJumpInChampSelect) return
      // 云顶没有选英雄环节
      if (lcs.gameflow.session?.gameData?.queue?.gameMode === 'TFT') return
      if (router.currentRoute.value.name !== 'aram') {
        rememberWorld('aram')
        void router.push({ name: 'aram' })
      }
      if (os.frontendSettings.flashInsteadOfShowInChampSelect) {
        const inBackground = !mws.show || mws.status === 'minimized' || mws.focus !== 'focused'
        if (inBackground) void wm.mainWindow.flashFrame(true)
        return
      }
      void wm.mainWindow.show(true)
    }
  )
}
