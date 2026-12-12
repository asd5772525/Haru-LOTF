import { NATIVE_SUPPORT } from '@main/native'
import icon from '@resources/LA_ICON.ico?asset'
import { globalShortcut } from 'electron'
import { comparer } from 'mobx'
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
  static readonly BASE_WIDTH = 320
  static readonly BASE_HEIGHT = 240
  static readonly MIN_WIDTH = 180
  static readonly MIN_HEIGHT = 80

  public shortcutTargetId: string
  private _electronAccelerator: string | null = null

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
        lineup: { default: settings.lineup, schema: z.any().nullable() }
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
      }
    })

    this.shortcutTargetId = `${this._namespace}/show`
  }

  private _applyOverlayBehavior() {
    if (!this._window || this._window.isDestroyed()) return
    this._window.setSkipTaskbar(true)
    this._window.setAlwaysOnTop(true, 'screen-saver', 1)
    this._window.setIgnoreMouseEvents(this.settings.clickThrough, { forward: true })
  }

  /** 快捷键：没有窗口就创建并显示，有就切换显示/隐藏 */
  toggle() {
    if (!this._window || this._window.isDestroyed()) {
      this.createWindow()
      return
    }
    if (this.state.show) this.hide()
    else this.show(true)
  }

  private _unregisterShortcut() {
    this._keyboardShortcuts.unregisterByTargetId(this.shortcutTargetId)
    if (this._electronAccelerator) {
      try {
        globalShortcut.unregister(this._electronAccelerator)
      } catch {
        // ignore
      }
      this._electronAccelerator = null
    }
    this.state.setShortcutBackend('none')
  }

  private _registerShortcut(shortcut: string | null) {
    this._unregisterShortcut()
    if (!shortcut) return

    // 1) 管理员模式下有原生键盘钩子：和其它 Akari 快捷键一样注册（游戏内也能响应）
    if (NATIVE_SUPPORT.nativeInput.available) {
      try {
        this._keyboardShortcuts.register(this.shortcutTargetId, shortcut, 'normal', () =>
          this.toggle()
        )
        this.state.setShortcutBackend('akari')
        return
      } catch (error) {
        this._logger.warn('Failed to register tft overlay shortcut (native)', error)
      }
    }

    // 2) 后备：Electron 系统级热键
    const acc = shortcutIdToAccelerator(shortcut)
    if (!acc) {
      this._logger.warn(`Unsupported tft overlay shortcut for globalShortcut: ${shortcut}`)
      return
    }
    try {
      if (globalShortcut.register(acc, () => this.toggle())) {
        this._electronAccelerator = acc
        this.state.setShortcutBackend('electron')
      } else {
        this._logger.warn(`globalShortcut.register returned false: ${acc}`)
      }
    } catch (error) {
      this._logger.warn('Failed to register tft overlay shortcut (electron)', error)
    }
  }

  private _watch() {
    if (!this.settings.pinned) {
      this._settingService.set('pinned', true)
    }

    this._mobxUtils.reaction(
      () => this.state.ready,
      (ready) => {
        if (!ready) return
        // 第一次由快捷键创建时，准备好就显示（不抢焦点）
        this.show(true)
        this._applyOverlayBehavior()
        this._window?.on('show', () => this._applyOverlayBehavior())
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

    // 云顶对局开始自动弹出（不抢焦点），结束自动隐藏
    this._mobxUtils.reaction(
      () => {
        const lc = this._leagueClient.data.gameflow
        const mode = lc.session?.gameData?.queue?.gameMode
        return lc.phase === 'InProgress' && mode === 'TFT'
      },
      (inTftGame) => {
        if (!this.settings.autoShowInTft) return
        if (inTftGame) {
          if (!this._window || this._window.isDestroyed()) this.createWindow()
          else this.show(true)
        } else if (this.state.show) {
          this.hide()
        }
      },
      { fireImmediately: true }
    )

    this._ipc.onCall(this._namespace, 'toggle', () => this.toggle())
  }

  override async onInit() {
    await super.onInit()
    this._watch()
  }

  override async onDispose() {
    this._unregisterShortcut()
    await super.onDispose()
  }

  override showOrRestore(_inactive = false) {
    if (!this._window || this._window.isDestroyed()) {
      this.createWindow()
      return
    }
    super.showOrRestore(true)
    this._applyOverlayBehavior()
  }

  override show(_inactive = false) {
    super.show(true)
    this._applyOverlayBehavior()
  }

  protected override getStatePropKeys() {
    return ['shortcutBackend'] as const
  }

  protected override getSettingPropKeys() {
    return ['showShortcut', 'clickThrough', 'autoShowInTft', 'lineup'] as const
  }
}
