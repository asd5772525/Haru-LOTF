import type { AramOverlayBench } from '@shared/haru/aram-bench-overlay'
import type { AramOverlayAugments } from '@shared/haru/aram-build'
import type { HintItemPlan } from '@shared/haru/game-hint'
import type { OverlayLineup } from '@shared/tft/lineup-insights'

import { BaseAkariWindowRenderer } from './base-akari-window'
import {
  MAIN_SHARD_NAMESPACE_AUX_WINDOW,
  MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW,
  MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW,
  MAIN_SHARD_NAMESPACE_MAIN_WINDOW,
  MAIN_SHARD_NAMESPACE_ONGOING_GAME_WINDOW,
  MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
  type WindowManagerRendererContext
} from './context'
import {
  useAuxWindowStore,
  useCdTimerWindowStore,
  useGameHintWindowStore,
  useMainWindowStore,
  useOngoingGameWindowStore,
  useTftOverlayWindowStore
} from './store'

export class AkariMainWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useMainWindowStore>,
  ReturnType<typeof useMainWindowStore>['settings']
> {
  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_MAIN_WINDOW,
      () => useMainWindowStore(),
      () => useMainWindowStore().settings
    )
  }

  onAskClose(fn: (...args: any[]) => void) {
    return this._context.ipc.onEventVue(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'close-asking', fn)
  }

  setCloseAction(value: string) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'closeAction', value)
  }

  override close(strategy?: string) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'closeMainWindow', strategy)
  }

  closeForce() {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'closeMainWindowForce')
  }

  /** 1.6.46：显示主窗口并跳转路由（route location 需可序列化） */
  navigate(to: { name: string; params?: Record<string, string>; query?: Record<string, string> }) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'navigate', to)
  }

  onNavigate(fn: (to: any) => void) {
    return this._context.ipc.onEventVue(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'navigate', fn)
  }

  setTrafficLightPosition(x: number, y: number) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_MAIN_WINDOW, 'setTrafficLightPosition', x, y)
  }
}

export class AkariAuxWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useAuxWindowStore>,
  ReturnType<typeof useAuxWindowStore>['settings']
> {
  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_AUX_WINDOW,
      () => useAuxWindowStore(),
      () => useAuxWindowStore().settings
    )
  }

  setAutoShow(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_AUX_WINDOW, 'autoShow', value)
  }

  setEnabled(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_AUX_WINDOW, 'enabled', value)
  }

  setShowSkinSelector(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_AUX_WINDOW, 'showSkinSelector', value)
  }

  /** 1.6.85：大厅助手跟随指挥台城邦 */
  setRegion(region: string | null) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_AUX_WINDOW, 'region', region)
  }

  repositionToAlignLeagueClientUx() {
    return this._context.ipc.call(
      MAIN_SHARD_NAMESPACE_AUX_WINDOW,
      'repositionToAlignLeagueClientUx',
      'top-right'
    )
  }
}

export class AkariOngoingGameWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useOngoingGameWindowStore>,
  ReturnType<typeof useOngoingGameWindowStore>['settings']
> {
  static SHOW_WINDOW_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE_ONGOING_GAME_WINDOW}/show`

  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_ONGOING_GAME_WINDOW,
      () => useOngoingGameWindowStore(),
      () => useOngoingGameWindowStore().settings
    )
  }

  setEnabled(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_ONGOING_GAME_WINDOW, 'enabled', value)
  }

  setShowShortcut(value: string | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_ONGOING_GAME_WINDOW,
      'showShortcut',
      value
    )
  }
}

export class AkariCdTimerWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useCdTimerWindowStore>,
  ReturnType<typeof useCdTimerWindowStore>['settings']
> {
  static SHOW_WINDOW_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW}/show`

  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW,
      () => useCdTimerWindowStore(),
      () => useCdTimerWindowStore().settings
    )
  }

  setEnabled(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW, 'enabled', value)
  }

  setShowShortcut(value: string | null) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW, 'showShortcut', value)
  }

  setTimerType(value: 'countdown' | 'countup') {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW, 'timerType', value)
  }

  setReverseAdjustmentDirection(value: boolean) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW,
      'reverseAdjustmentDirection',
      value
    )
  }

  // 一份复制后的逻辑, 嗯. 就这样吧
  sendInGame(text: string) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_CD_TIMER_WINDOW, 'sendInGame', text)
  }
}

export class AkariTftOverlayWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useTftOverlayWindowStore>,
  ReturnType<typeof useTftOverlayWindowStore>['settings']
> {
  static SHOW_WINDOW_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW}/show`
  static PREV_LINEUP_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW}/prev-lineup`
  static NEXT_LINEUP_SHORTCUT_TARGET_ID = `${MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW}/next-lineup`

  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      () => useTftOverlayWindowStore(),
      () => useTftOverlayWindowStore().settings
    )
  }

  setShowShortcut(value: string | null) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'showShortcut', value)
  }

  setClickThrough(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'clickThrough', value)
  }

  /** 打开云顶小窗（没有就创建，不抢焦点） */
  open() {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'open')
  }

  /** 鼠标在小窗按钮上：穿透模式下临时接收点击 */
  setHoverControls(value: boolean) {
    return this._context.ipc.call(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'setHoverControls',
      value
    )
  }

  /** 拖把手调整小窗大小 */
  /** 1.6.53：替补席模式按内容高度贴合；null = 恢复原来的大小 */
  fitBench(height: number | null) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'fitBench', height)
  }

  resizeTo(width: number, height: number) {
    return this._context.ipc.call(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'resizeTo',
      width,
      height
    )
  }

  /** 展开（过渡细节）/ 收起（只看成型阵容） */
  setExpanded(value: boolean) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'setExpanded', value)
  }

  setAutoShowInTft(value: boolean) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'autoShowInTft',
      value
    )
  }

  /** 写入小窗阵容快照（纯数据，可结构化克隆） */
  setLineup(value: OverlayLineup | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'lineup',
      value ? JSON.parse(JSON.stringify(value)) : null
    )
  }

  /** 1.6.42：第二个钉住的阵容（小窗里两个圆点切换） */
  setLineup2(value: OverlayLineup | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'lineup2',
      value ? JSON.parse(JSON.stringify(value)) : null
    )
  }

  /** 1.6.38：写入 / 清空大乱斗推荐海克斯快照（不为空时小窗显示海克斯） */
  setAramAugments(value: AramOverlayAugments | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'aramAugments',
      value ? JSON.parse(JSON.stringify(value)) : null
    )
  }

  /** 1.6.46：大乱斗选人替补席胜率快照（不为空时小窗显示它） */
  setAramBench(value: AramOverlayBench | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'aramBench',
      value ? JSON.parse(JSON.stringify(value)) : null
    )
  }

  setPrevLineupShortcut(value: string | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'prevLineupShortcut',
      value
    )
  }

  setNextLineupShortcut(value: string | null) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'nextLineupShortcut',
      value
    )
  }

  /** 写入可切换的阵容列表（收藏 + 我的阵容；不含图片） */
  setCycle(value: OverlayLineup[]) {
    return this._context.setting.set(
      MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW,
      'cycle',
      JSON.parse(JSON.stringify(value))
    )
  }

  /** 切到上一个 / 下一个阵容（与快捷键相同） */
  cycleLineup(dir: 1 | -1) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'cycleLineup', dir)
  }

  /** 打开 / 关闭小窗（与快捷键相同） */
  toggle() {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_TFT_OVERLAY_WINDOW, 'toggle')
  }
}

/** 1.6.65：对局内提示 */
export class AkariGameHintWindow extends BaseAkariWindowRenderer<
  ReturnType<typeof useGameHintWindowStore>,
  ReturnType<typeof useGameHintWindowStore>['settings']
> {
  constructor(_context: WindowManagerRendererContext) {
    super(
      _context,
      MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW,
      () => useGameHintWindowStore(),
      () => useGameHintWindowStore().settings
    )
  }

  setEnabled(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'enabled', value)
  }

  setShowThreat(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'showThreat', value)
  }

  setShowAntiHeal(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'showAntiHeal', value)
  }

  setShowEvent(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'showEvent', value)
  }

  /** 1.6.75：卡片跟随指挥台城邦 */
  setRegion(region: string | null) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'region', region)
  }

  /** 1.6.76：选人时导入的出装，对局里卡片提示 */
  setItemPlan(plan: HintItemPlan | null) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'itemPlan', plan)
  }

  setShowItems(value: boolean) {
    return this._context.setting.set(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'showItems', value)
  }

  /** 1.6.75：调整位置（打开后卡片可拖动） */
  arrange(on: boolean) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'arrange', on)
  }

  moveBy(dx: number, dy: number) {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'moveBy', dx, dy)
  }

  resetPosition() {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'resetPosition')
  }

  /** 设置里的「预览」：显示 6 秒示例卡片 */
  preview() {
    return this._context.ipc.call(MAIN_SHARD_NAMESPACE_GAME_HINT_WINDOW, 'preview')
  }
}
