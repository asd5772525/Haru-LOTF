import type { AramOverlayBench } from '@shared/haru/aram-bench-overlay'
import type { AramOverlayAugments } from '@shared/haru/aram-build'
import type { GameHint, HintItemPlan } from '@shared/haru/game-hint'
import { DownloadTask, MainWindowCloseAction } from '@shared/shards/window-manager'
import type { OverlayLineup } from '@shared/tft/lineup-insights'
import { defineStore } from 'pinia'
import { ref, shallowReactive, shallowRef } from 'vue'

export function useBasicWindowStates() {
  const status = ref<'normal' | 'maximized' | 'minimized'>('normal')
  const focus = ref<'focused' | 'blurred'>('blurred')
  const show = ref(false)
  const bounds = ref(null)
  const ready = ref(false)

  return {
    status,
    focus,
    bounds,
    show,
    ready
  }
}

export const useWindowManagerStore = defineStore('shard:window-manager-renderer', () => {
  const settings = shallowReactive({
    backgroundMaterial: 'none' as 'none' | 'mica',
    contentProtection: false
  })

  const supportsMica = ref(false)

  const downloadTasks = shallowRef<DownloadTask[]>([])

  return {
    settings,
    supportsMica,
    downloadTasks
  }
})

export const useMainWindowStore = defineStore('shard:window-manager-renderer/main-window', () => {
  const settings = shallowReactive({
    closeAction: 'ask' as MainWindowCloseAction,
    opacity: 1,
    pinned: false
  })

  const basicWindowState = useBasicWindowStates()

  return {
    settings,
    ...basicWindowState
  }
})

export const useAuxWindowStore = defineStore('shard:window-manager-renderer/aux-window', () => {
  const settings = shallowReactive({
    enabled: true,
    autoShow: true,
    opacity: 0.9,
    pinned: true,
    showSkinSelector: false,
    /** 1.6.85：跟随指挥台城邦 */
    region: null as string | null
  })

  const basicWindowState = useBasicWindowStates()

  return {
    settings,
    ...basicWindowState
  }
})

export const useOngoingGameWindowStore = defineStore(
  'shard:window-manager-renderer/ongoing-game-window',
  () => {
    const settings = shallowReactive({
      enabled: true,
      showShortcut: null as string | null,
      opacity: 1,
      pinned: true
    })

    const basicWindowState = useBasicWindowStates()
    const fakeShow = ref(false)

    return {
      settings,
      ...basicWindowState,
      fakeShow
    }
  }
)

export const useCdTimerWindowStore = defineStore(
  'shard:window-manager-renderer/cd-timer-window',
  () => {
    const settings = shallowReactive({
      enabled: true,
      opacity: 1,
      pinned: true,
      showShortcut: null as string | null,
      timerType: 'countdown' as 'countdown' | 'countup',
      reverseAdjustmentDirection: false
    })

    const basicWindowState = useBasicWindowStates()
    const supportedGameModes = ref<
      {
        gameMode: string
        abilityHaste: number
      }[]
    >([])
    const gameTime = ref<number | null>(null)

    return {
      settings,
      supportedGameModes,
      gameTime,
      ...basicWindowState
    }
  }
)

export const useTftOverlayWindowStore = defineStore(
  'shard:window-manager-renderer/tft-overlay-window',
  () => {
    const settings = shallowReactive({
      opacity: 0.9,
      pinned: true,
      showShortcut: null as string | null,
      clickThrough: false,
      autoShowInTft: true,
      expanded: false,
      lineup: null as OverlayLineup | null,
      prevLineupShortcut: null as string | null,
      nextLineupShortcut: null as string | null,
      cycle: [] as OverlayLineup[],
      /** 1.6.42 第二个钉住的阵容 */
      lineup2: null as OverlayLineup | null,
      /** 1.6.38 大乱斗推荐海克斯快照 */
      aramAugments: null as AramOverlayAugments | null,
      /** 1.6.46 大乱斗选人替补席胜率 */
      aramBench: null as AramOverlayBench | null
    })

    const basicWindowState = useBasicWindowStates()
    const shortcutBackend = ref<'akari' | 'electron' | 'none'>('none')

    return {
      settings,
      shortcutBackend,
      ...basicWindowState
    }
  }
)

/** 1.6.65：对局内提示（阵亡时出现） */
export const useGameHintWindowStore = defineStore(
  'shard:window-manager-renderer/game-hint-window',
  () => {
    const settings = shallowReactive({
      enabled: true,
      opacity: 0.9,
      pinned: true,
      showThreat: true,
      showAntiHeal: true,
      showEvent: true,
      region: null as string | null,
      showItems: true,
      itemPlan: null as HintItemPlan | null
    })

    const basicWindowState = useBasicWindowStates()
    const hint = shallowRef<GameHint | null>(null)
    const preview = ref(false)
    const arranging = ref(false)

    return {
      settings,
      hint,
      preview,
      arranging,
      ...basicWindowState
    }
  }
)
