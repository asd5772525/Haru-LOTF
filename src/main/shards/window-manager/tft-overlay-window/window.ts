import { NATIVE_SUPPORT } from '@main/native'
import icon from '@resources/HARU_ICON.ico?asset&asarUnpack'
import { clipboard, globalShortcut } from 'electron'
import { comparer, runInAction } from 'mobx'
import { z } from 'zod'

import { BaseAkariWindow } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { shortcutIdToAccelerator } from './accelerator'
import { TftOverlayWindowSettings, TftOverlayWindowState } from './state'

/**
 * 云顶置顶小窗：只显示选定阵容的英雄和核心装备（主窗口写入的快照）。
 * 不读取游戏画面或内存；透明、置顶、可鼠标穿透，快捷键开关。
 * 注意：游戏在「全屏（独占）」模式下任何置顶窗口都显示不出来，需要用「无边框」模式。
 */
export class AkariTftOverlayWindow extends BaseAkariWindow<
  TftOverlayWindowState,
  TftOverlayWindowSettings
> {
  static readonly NAMESPACE_SUFFIX = 'tft-overlay-window'
  static readonly HTML_ENTRY = 'tft-overlay-window.html'
  static readonly TITLE = 'TFT Overlay'
  /** 1.6.42 设计 B：收起 = 一行 340×40，展开 = 单列 340×724 */
  static readonly BASE_WIDTH = 340
  static readonly BASE_HEIGHT = 40
  static readonly MIN_WIDTH = 260
  static readonly MIN_HEIGHT = 40
  static readonly LAYOUT_REV = 2

  public shortcutTargetId: string
  public prevLineupTargetId: string
  public nextLineupTargetId: string
  /** targetId → 用 Electron 系统热键注册时的加速键 */
  private _electronAccelerators = new Map<string, string>()
  private _shortcutBackends = new Map<string, 'akari' | 'electron' | 'none'>()

  constructor(_context: WindowManagerMainContext) {
    const state = new TftOverlayWindowState()
    const settings = new TftOverlayWindowSettings()

    super(_context, AkariTftOverlayWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: AkariTftOverlayWindow.BASE_WIDTH,
      baseHeight: AkariTftOverlayWindow.BASE_HEIGHT,
      minWidth: AkariTftOverlayWindow.MIN_WIDTH,
      minHeight: AkariTftOverlayWindow.MIN_HEIGHT,
      htmlEntry: AkariTftOverlayWindow.HTML_ENTRY,
      rememberPosition: true,
      rememberSize: true,
      repositionWindowIfInvisible: true,
      settingSchema: {
        pinned: { default: settings.pinned, schema: z.boolean(), transform: () => true },
        showShortcut: { default: settings.showShortcut, schema: z.string().nullable() },
        clickThrough: { default: settings.clickThrough, schema: z.boolean() },
        autoShowInTft: { default: settings.autoShowInTft, schema: z.boolean() },
        expanded: { default: settings.expanded, schema: z.boolean() },
        collapsedSize: { default: settings.collapsedSize, schema: z.any().nullable() },
        expandedSize: { default: settings.expandedSize, schema: z.any().nullable() },
        lineup: { default: settings.lineup, schema: z.any().nullable() },
        prevLineupShortcut: { default: settings.prevLineupShortcut, schema: z.string().nullable() },
        nextLineupShortcut: { default: settings.nextLineupShortcut, schema: z.string().nullable() },
        cycle: { default: settings.cycle, schema: z.array(z.any()) },
        lineup2: { default: settings.lineup2, schema: z.any().nullable() },
        layoutRev: { default: settings.layoutRev, schema: z.number() },
        aramAugments: { default: settings.aramAugments, schema: z.any().nullable() },
        aramBench: { default: settings.aramBench, schema: z.any().nullable() }
      },
      browserWindowOptions: {
        title: AkariTftOverlayWindow.TITLE,
        icon,
        show: false,
        frame: false,
        resizable: true,
        focusable: true,
        type: 'panel',
        alwaysOnTop: true,
        maximizable: false,
        minimizable: false,
        fullscreenable: false,
        transparent: true,
        skipTaskbar: true,
        roundedCorners: false,
        hasShadow: false,
        autoHideMenuBar: true,
        backgroundColor: '#00000000',
        titleBarStyle: 'hidden'
      },
      // 1.6.62：隐藏 5 分钟后释放渲染进程，下次打开时重建
      idleReleaseMs: 5 * 60 * 1000
    })

    this.shortcutTargetId = `${this._namespace}/show`
    this.prevLineupTargetId = `${this._namespace}/prev-lineup`
    this.nextLineupTargetId = `${this._namespace}/next-lineup`
  }

  private _applyOverlayBehavior() {
    if (!this._window || this._window.isDestroyed()) return
    this._window.setSkipTaskbar(true)
    this._window.setAlwaysOnTop(true, 'screen-saver', 1)
    this._window.setIgnoreMouseEvents(this.settings.clickThrough && !this._hoverControls, {
      forward: true
    })
  }

  /**
   * 鼠标在小窗的按钮 / 调整大小把手上：穿透模式下临时接收点击，
   * 否则开了穿透就再也点不到「穿透中」按钮关掉它。
   */
  private _hoverControls = false

  setHoverControls(value: boolean) {
    if (this._hoverControls === value) return
    this._hoverControls = value
    this._applyOverlayBehavior()
  }

  /** 拖右下角把手调整大小（透明窗口在 Windows 上不能拖边框调整） */
  resizeTo(width: number, height: number) {
    const w = this._window
    if (!w || w.isDestroyed()) return
    const cw = Math.max(AkariTftOverlayWindow.MIN_WIDTH, Math.min(2400, Math.round(width)))
    // 收起是一行：高度固定，只能拖宽度
    const ch = this.settings.expanded
      ? Math.max(120, Math.min(1600, Math.round(height)))
      : AkariTftOverlayWindow.BASE_HEIGHT
    w.setContentSize(cw, ch)
  }

  /** 1.6.53：替补席模式前的窗口大小（贴合内容后再恢复） */
  private _preBenchSize: { width: number; height: number } | null = null

  /** 替补席：窗口高度贴合内容，宽度收窄；null = 恢复进入替补席前的大小。不写入设置 */
  fitBench(height: number | null) {
    const w = this._window
    if (!w || w.isDestroyed()) return
    if (height === null || !Number.isFinite(height)) {
      if (this._preBenchSize) {
        w.setContentSize(this._preBenchSize.width, this._preBenchSize.height)
        this._preBenchSize = null
      }
      return
    }
    const [cw, ch] = w.getContentSize()
    if (!this._preBenchSize) this._preBenchSize = { width: cw, height: ch }
    const width = Math.min(this._preBenchSize.width, 300)
    const h = Math.max(80, Math.min(520, Math.round(height)))
    if (cw !== width || ch !== h)
      w.setContentSize(Math.max(AkariTftOverlayWindow.MIN_WIDTH, width), h)
  }

  /** 窗口还没准备好时，准备好后要显示 */
  private _showWhenReady = false

  /** 真正把小窗摆到最前（不抢焦点）；不依赖 state.show，直接看窗口本身是否可见 */
  private _reveal() {
    const w = this._window
    if (!w || w.isDestroyed()) return
    if (w.isMinimized()) w.restore()
    if (!w.isVisible()) w.showInactive()
    this._applyOverlayBehavior()
    w.moveTop()
    this.repositionWindowIfInvisible()
  }

  /** 打开小窗：没有窗口就创建，准备好后显示；已有就直接显示 */
  open() {
    if (!this._window || this._window.isDestroyed()) {
      this._showWhenReady = true
      this.createWindow()
      return
    }
    if (!this.state.ready) {
      this._showWhenReady = true
      return
    }
    this._reveal()
  }

  /** 快捷键 / 按钮：没打开就打开，打开了就隐藏 */
  toggle() {
    const w = this._window
    if (w && !w.isDestroyed() && this.state.ready && w.isVisible()) {
      this.hide()
      return
    }
    this.open()
  }

  private _unregisterShortcut(targetId = this.shortcutTargetId) {
    this._keyboardShortcuts.unregisterByTargetId(targetId)
    const acc = this._electronAccelerators.get(targetId)
    if (acc) {
      try {
        globalShortcut.unregister(acc)
      } catch {
        // ignore
      }
      this._electronAccelerators.delete(targetId)
    }
    this._shortcutBackends.set(targetId, 'none')
    if (targetId === this.shortcutTargetId) this.state.setShortcutBackend('none')
  }

  private _registerShortcut(
    shortcut: string | null,
    targetId = this.shortcutTargetId,
    cb: () => void = () => this.toggle()
  ) {
    this._unregisterShortcut(targetId)
    if (!shortcut) return
    const setBackend = (b: 'akari' | 'electron') => {
      this._shortcutBackends.set(targetId, b)
      if (targetId === this.shortcutTargetId) this.state.setShortcutBackend(b)
    }

    // 1) 管理员模式下有原生键盘钩子：和其它 Akari 快捷键一样注册（游戏内也能响应）
    if (NATIVE_SUPPORT.nativeInput.available) {
      try {
        this._keyboardShortcuts.register(targetId, shortcut, 'normal', cb)
        setBackend('akari')
        return
      } catch (error) {
        this._logger.warn(`Failed to register tft overlay shortcut (native) ${targetId}`, error)
      }
    }

    // 2) 后备：Electron 系统级热键
    const acc = shortcutIdToAccelerator(shortcut)
    if (!acc) {
      this._logger.warn(`Unsupported tft overlay shortcut for globalShortcut: ${shortcut}`)
      return
    }
    try {
      if (globalShortcut.register(acc, cb)) {
        this._electronAccelerators.set(targetId, acc)
        setBackend('electron')
      } else {
        this._logger.warn(`globalShortcut.register returned false: ${acc}`)
      }
    } catch (error) {
      this._logger.warn('Failed to register tft overlay shortcut (electron)', error)
    }
  }

  /**
   * 快捷键切换小窗阵容：在「收藏 + 我的阵容」里前后切换（主窗口写入的列表）。
   * 有阵容码就顺手复制，方便去阵容规划器导入；小窗没开就打开。
   */
  cycleLineup(dir: 1 | -1) {
    const list = this.settings.cycle ?? []
    if (!list.length) {
      this._logger.info('No lineups to cycle (no favorites / my lineups)')
      const cur = this.settings.lineup
      // 小窗里提示一下「没有可切换的阵容」
      if (cur)
        void this._settingService.set('lineup', {
          ...cur,
          cycledAt: Date.now(),
          cycleKind: undefined
        })
      this.open()
      return
    }
    const curName = this.settings.lineup?.name
    const idx = list.findIndex((l) => l.name === curName)
    const next = idx < 0 ? (dir > 0 ? 0 : list.length - 1) : (idx + dir + list.length) % list.length
    const target = list[next]
    let copiedAt: number | undefined
    if (target.code) {
      try {
        clipboard.writeText(target.code)
        copiedAt = Date.now()
      } catch {
        copiedAt = undefined
      }
    }
    void this._settingService.set('lineup', {
      ...target,
      savedAt: Date.now(),
      cycledAt: Date.now(),
      copiedAt
    })
    this.open()
  }

  private _watch() {
    if (!this.settings.pinned) {
      this._settingService.set('pinned', true)
    }

    this._mobxUtils.reaction(
      () => this.state.ready,
      (ready) => {
        if (!ready) return
        this._window?.on('show', () => this._applyOverlayBehavior())
        // 由按钮 / 快捷键 / 对局开始触发创建时，准备好就显示（不抢焦点）
        if (this._showWhenReady) {
          this._showWhenReady = false
          this._reveal()
        }
        this._window?.on('system-context-menu', (e) => e.preventDefault())
      },
      { fireImmediately: true }
    )

    this._mobxUtils.reaction(
      () => this.settings.clickThrough,
      () => this._applyOverlayBehavior()
    )

    this._mobxUtils.reaction(
      () => [this.settings.showShortcut, this._windowManager.state.isManagerFinishedInit] as const,
      ([shortcut, finished]) => {
        if (!finished) return
        this._registerShortcut(shortcut)
      },
      { fireImmediately: true, equals: comparer.shallow }
    )

    this._mobxUtils.reaction(
      () =>
        [
          this.settings.prevLineupShortcut,
          this.settings.nextLineupShortcut,
          this._windowManager.state.isManagerFinishedInit
        ] as const,
      ([prev, next, finished]) => {
        if (!finished) return
        this._registerShortcut(prev, this.prevLineupTargetId, () => this.cycleLineup(-1))
        this._registerShortcut(next, this.nextLineupTargetId, () => this.cycleLineup(1))
      },
      { fireImmediately: true, equals: comparer.shallow }
    )

    // 云顶对局开始自动弹出（不抢焦点），结束自动隐藏
    this._mobxUtils.reaction(
      () => {
        const lc = this._leagueClient.data.gameflow
        const queue = lc.session?.gameData?.queue
        const isTft = queue?.gameMode === 'TFT' || /TFT/i.test(String(queue?.type ?? ''))
        const inGame =
          lc.phase === 'InProgress' || lc.phase === 'GameStart' || lc.phase === 'Reconnect'
        return inGame && isTft
      },
      (inTftGame) => {
        if (!this.settings.autoShowInTft) return
        if (inTftGame) {
          this._logger.info('TFT game detected, opening overlay')
          this.open()
        } else if (this._window && !this._window.isDestroyed() && this._window.isVisible()) {
          this.hide()
        }
      },
      { fireImmediately: true }
    )

    // 1.6.38：大乱斗 / 海克斯大乱斗对局开始时，有推荐海克斯快照就自动打开小窗（只显示），结束隐藏
    this._mobxUtils.reaction(
      () => {
        const lc = this._leagueClient.data.gameflow
        const mode = lc.session?.gameData?.queue?.gameMode
        const isAram = mode === 'ARAM' || mode === 'KIWI'
        const inGame =
          lc.phase === 'InProgress' || lc.phase === 'GameStart' || lc.phase === 'Reconnect'
        return inGame && isAram
      },
      (inAramGame) => {
        if (inAramGame) {
          if (!this.settings.aramAugments) return
          this._logger.info('ARAM game detected, opening augment overlay')
          // 收起的一行放不下海克斯列表
          if (!this.settings.expanded) void this.setExpanded(true)
          this.open()
        } else if (
          this._window &&
          !this._window.isDestroyed() &&
          this._window.isVisible() &&
          this.settings.aramAugments
        ) {
          this.hide()
        }
      }
    )

    // 1.6.46：大乱斗选人时有替补席快照就打开小窗显示；离开选人后由上面的对局逻辑接管（没有海克斯快照就收起）
    let openedForBench = false
    this._mobxUtils.reaction(
      () => {
        const lc = this._leagueClient.data.gameflow
        const mode = lc.session?.gameData?.queue?.gameMode
        return (
          lc.phase === 'ChampSelect' &&
          (mode === 'ARAM' || mode === 'KIWI') &&
          !!this.settings.aramBench
        )
      },
      (show) => {
        if (show) {
          if (this._window && !this._window.isDestroyed() && this._window.isVisible()) return
          if (!this.settings.expanded) void this.setExpanded(true)
          openedForBench = true
          this.open()
        } else if (openedForBench) {
          openedForBench = false
          const lc = this._leagueClient.data.gameflow
          const inGame =
            lc.phase === 'InProgress' || lc.phase === 'GameStart' || lc.phase === 'Reconnect'
          if (inGame && this.settings.aramAugments) return
          if (this._window && !this._window.isDestroyed() && this._window.isVisible()) this.hide()
        }
      }
    )

    this._ipc.onCall(this._namespace, 'toggle', () => this.toggle())
    this._ipc.onCall(this._namespace, 'cycleLineup', (_, dir: number) =>
      this.cycleLineup(dir < 0 ? -1 : 1)
    )
    this._ipc.onCall(this._namespace, 'open', () => this.open())
    this._ipc.onCall(this._namespace, 'setHoverControls', (_, value: boolean) =>
      this.setHoverControls(!!value)
    )
    this._ipc.onCall(this._namespace, 'fitBench', (_, height: number | null) =>
      this.fitBench(height === null ? null : Number(height))
    )
    this._ipc.onCall(this._namespace, 'resizeTo', (_, width: number, height: number) =>
      this.resizeTo(Number(width), Number(height))
    )
    this._ipc.onCall(this._namespace, 'setExpanded', (_, value: boolean) =>
      this.setExpanded(!!value)
    )
  }

  static readonly EXPANDED_WIDTH = 340
  static readonly EXPANDED_HEIGHT = 724

  /** 展开 / 收起：记住当前模式的大小，切到另一模式记住的大小（左上角不动） */
  async setExpanded(value: boolean) {
    const w = this._window
    if (w && !w.isDestroyed()) {
      const [width, height] = w.getContentSize()
      await this._settingService.set(this.settings.expanded ? 'expandedSize' : 'collapsedSize', {
        width,
        height
      })
      const target = value
        ? (this.settings.expandedSize ?? {
            width: AkariTftOverlayWindow.EXPANDED_WIDTH,
            height: AkariTftOverlayWindow.EXPANDED_HEIGHT
          })
        : {
            width: this.settings.collapsedSize?.width ?? AkariTftOverlayWindow.BASE_WIDTH,
            height: AkariTftOverlayWindow.BASE_HEIGHT
          }
      if (value !== this.settings.expanded) {
        w.setContentSize(Math.round(target.width), Math.round(target.height))
        this.repositionWindowIfInvisible()
      }
    }
    await this._settingService.set('expanded', value)
  }

  override async onInit() {
    await super.onInit()
    // 1.6.42：升级到设计 B，旧的窗口大小作废（收起 340×40 / 展开 340×724）
    if ((this.settings.layoutRev ?? 0) < AkariTftOverlayWindow.LAYOUT_REV) {
      await this._settingService.set('collapsedSize', null)
      await this._settingService.set('expandedSize', null)
      await this._settingService.set('layoutRev', AkariTftOverlayWindow.LAYOUT_REV)
      const width = this.settings.expanded
        ? AkariTftOverlayWindow.EXPANDED_WIDTH
        : AkariTftOverlayWindow.BASE_WIDTH
      const height = this.settings.expanded
        ? AkariTftOverlayWindow.EXPANDED_HEIGHT
        : AkariTftOverlayWindow.BASE_HEIGHT
      const tb = this.state.trackedBounds
      if (tb) runInAction(() => (this.state.trackedBounds = { ...tb, width, height }))
      const w = this._window
      if (w && !w.isDestroyed()) w.setContentSize(width, height)
    }
    this._watch()
  }

  override async onDispose() {
    this._unregisterShortcut()
    this._unregisterShortcut(this.prevLineupTargetId)
    this._unregisterShortcut(this.nextLineupTargetId)
    await super.onDispose()
  }

  override showOrRestore(_inactive = false) {
    this.open()
  }

  override show(_inactive = false) {
    this.open()
  }

  protected override getStatePropKeys() {
    return ['shortcutBackend'] as const
  }

  protected override getSettingPropKeys() {
    return [
      'showShortcut',
      'clickThrough',
      'autoShowInTft',
      'lineup',
      'expanded',
      'prevLineupShortcut',
      'nextLineupShortcut',
      'cycle',
      'lineup2',
      'aramAugments',
      'aramBench'
    ] as const
  }
}
