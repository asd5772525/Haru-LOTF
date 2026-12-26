import { is } from '@electron-toolkit/utils'
import { i18next } from '@main/i18n'
import { Paths } from '@shared/utils/types'
import {
  BrowserWindow,
  BrowserWindowConstructorOptions,
  Event,
  IgnoreMouseEventsOptions,
  app,
  dialog,
  shell
} from 'electron'
import { comparer, observable, runInAction } from 'mobx'
import EventEmitter from 'node:events'
import path from 'node:path'
import { z } from 'zod'

import type { WindowManagerMain } from '.'
import { AkariProtocolMain } from '../akari-protocol'
import { AppCommonMain } from '../app-common'
import { GameClientMain } from '../game-client'
import { AkariIpcMain } from '../ipc'
import { KeyboardShortcutsMain } from '../keyboard-shortcuts'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { MobxUtilsMain } from '../mobx-utils'
import { SettingSchema } from '../setting-factory'
import { SetterSettingService } from '../setting-factory/setter-setting-service'
import type { WindowManagerMainContext } from './context'
import { repositionWindowIfInvisible } from './window-position-service'

/** 1.6.62：这些阶段离对局还远，游戏内小窗可以先释放 */
const AWAY_FROM_GAME_PHASES = new Set(['None', 'Lobby', 'Matchmaking', 'CheckedIntoTournament'])

/** 1.6.62：离开对局多久后释放游戏内小窗（留出客户端重启、再来一局的余量） */
export const GAME_WINDOW_RELEASE_DELAY_MS = 2 * 60 * 1000

/**
 * 具备的一些基础属性
 */
export interface BaseAkariWindowBasicState {
  status: 'normal' | 'maximized' | 'minimized'

  focus: 'focused' | 'blurred'

  ready: boolean

  show: boolean

  trackedBounds: Electron.Rectangle | null
}

export interface AkariBaseWindowConfig<TSettings extends BaseAkariWindowBasicSetting> {
  baseWidth: number
  baseHeight: number
  minWidth: number
  minHeight: number

  /**
   * 设置项的额外 schema
   */
  settingSchema?: SettingSchema<TSettings>

  /**
   * HTML 入口文件, 对应 renderer 目录下对应文件
   */
  htmlEntry: string | { path: string; hash: string }

  /**
   * 重新定位窗口, 当窗口不可见时, default: false
   */
  repositionWindowIfInvisible?: boolean

  /**
   * 将记忆上一次的窗口位置, default: false
   */
  rememberPosition?: boolean

  /**
   * 将记忆上一次的窗口大小, default: false
   */
  rememberSize?: boolean

  /**
   * BrowserWindow 选项
   */
  browserWindowOptions?: BrowserWindowConstructorOptions

  /**
   * 1.6.62：窗口隐藏超过这么久（毫秒）就销毁 BrowserWindow 释放渲染进程内存，
   * 下次 show / showOrRestore 时自动重建。不设置则只隐藏不销毁（旧行为）
   */
  idleReleaseMs?: number
}

export interface BaseAkariWindowBasicSetting {
  pinned: boolean

  // 一些情况下, 在设置非 1 的不透明度后将完全不可见
  // 该问题位于 https://github.com/electron/electron/issues/45730
  opacity: number
}

/**
 * 预制菜, 封装了窗口的常见状态
 */
export abstract class BaseAkariWindow<
  TState extends BaseAkariWindowBasicState,
  TSettings extends BaseAkariWindowBasicSetting
> extends EventEmitter {
  protected _window: BrowserWindow | null = null
  protected _namespace: string
  protected _partition: string
  protected _logger: AkariLogger

  protected _forceReadyTimerId: NodeJS.Timeout | null = null
  protected _trueClose = false

  /**
   * 1.6.62：渲染进程已释放（或按需创建尚未创建），下次显示时需要重建窗口
   */
  protected readonly _releasedBox = observable.box(false)
  private _pendingShow: { inactive: boolean } | null = null
  private _idleReleaseTimer: NodeJS.Timeout | null = null

  protected readonly _settingService: SetterSettingService<TSettings>

  protected readonly _appCommon: AppCommonMain

  /** an alias for this._context.ipc */
  protected readonly _ipc: AkariIpcMain

  /** an alias for this._context.mobxUtils */
  protected readonly _mobxUtils: MobxUtilsMain

  /** an alias for this._context.leagueClient */
  protected readonly _leagueClient: LeagueClientMain

  /** an alias for this._context.gameClient */
  protected readonly _gameClient: GameClientMain

  /** an alias for this._context.windowManager */
  protected readonly _windowManager: WindowManagerMain

  /** an alias for this._context.loggerFactory */
  protected readonly _loggerFactory: LoggerFactoryMain

  /** an alias for this._context.protocol */
  protected readonly _protocol: AkariProtocolMain

  protected readonly _keyboardShortcuts: KeyboardShortcutsMain

  constructor(
    /**
     * 由窗口管理器提供的上下文信息
     */
    protected _context: WindowManagerMainContext,

    /**
     * 命名空间后缀, {windowManagerId}/{suffix}
     */
    protected _namespaceSuffix: string,

    /**
     * 窗口封装状态
     */
    public state: TState,

    /**
     * 窗口设置项状态
     */
    public settings: TSettings,

    protected _config: AkariBaseWindowConfig<TSettings>
  ) {
    super()

    this._namespace = `${_context.namespace}/${_namespaceSuffix}`
    this._partition = `persist:${_namespaceSuffix}`
    this._logger = _context.loggerFactory.create(this._namespace)
    this._appCommon = _context.appCommon
    this._ipc = _context.ipc
    this._mobxUtils = _context.mobxUtils
    this._leagueClient = _context.leagueClient
    this._gameClient = _context.gameClient
    this._windowManager = _context.windowManager
    this._loggerFactory = _context.loggerFactory
    this._protocol = _context.protocol
    this._keyboardShortcuts = _context.keyboardShortcuts
    this._settingService = _context.settingFactory.register(
      this._namespace,
      {
        // @ts-ignore
        pinned: { default: this.settings.pinned, schema: z.boolean() },
        opacity: { default: this.settings.opacity, schema: z.number() },
        ...this._config.settingSchema
      },
      this.settings
    )
  }

  get window() {
    return this._window
  }

  protected _baseWindowIpcCall() {
    this._context.ipc.onCall(this._namespace, 'setSize', async (_, width, height, animate) => {
      this._window?.setSize(width, height, animate)
    })

    this._context.ipc.onCall(this._namespace, 'getSize', async () => {
      return this._window?.getSize()
    })

    this._context.ipc.onCall(this._namespace, 'setPosition', async (_, x, y, animate) => {
      this._window?.setPosition(x, y, animate)
    })

    this._context.ipc.onCall(this._namespace, 'getPosition', async () => {
      return this._window?.getPosition()
    })

    this._context.ipc.onCall(this._namespace, 'minimize', async () => {
      this._window?.minimize()
    })

    this._context.ipc.onCall(this._namespace, 'maximize', async () => {
      this._window?.maximize()
    })

    this._context.ipc.onCall(this._namespace, 'unmaximize', async () => {
      this._window?.unmaximize()
    })

    // 1.6.59：把键盘焦点真正拉回这个窗口（启动时焦点可能落在别的置顶小窗上，输入框打不进字）
    this._context.ipc.onCall(this._namespace, 'focusKeyboard', async () => {
      const w = this._window
      if (!w || w.isDestroyed()) return
      if (w.isMinimized()) w.restore()
      if (!w.isVisible()) w.show()
      w.focus()
      w.webContents.focus()
    })

    this._context.ipc.onCall(this._namespace, 'restore', async () => {
      this._window?.restore()
    })

    this._context.ipc.onCall(this._namespace, 'close', async () => {
      this._window?.close()
    })

    this._context.ipc.onCall(this._namespace, 'toggleDevtools', async () => {
      this._window?.webContents.toggleDevTools()
    })

    this._context.ipc.onCall(this._namespace, 'setTitle', (_, title) => {
      this._window?.setTitle(title)
    })

    this._context.ipc.onCall(this._namespace, 'hide', () => {
      this.hide()
    })

    this._context.ipc.onCall(this._namespace, 'show', (_, inactive: boolean = false) => {
      this.showOrRestore(inactive)
    })

    // 任务栏闪烁提醒（不抢前台）。窗口隐藏在托盘时先最小化到任务栏，再闪烁
    this._context.ipc.onCall(this._namespace, 'flashFrame', (_, flag: boolean = true) => {
      const w = this._window
      if (!w || w.isDestroyed()) return
      if (!flag) {
        w.flashFrame(false)
        return
      }
      if (w.isFocused()) return
      if (!w.isVisible()) {
        w.minimize()
      }
      w.flashFrame(true)
      w.once('focus', () => {
        if (!w.isDestroyed()) w.flashFrame(false)
      })
    })

    this._context.ipc.onCall(this._namespace, 'resetPosition', () => {
      this.resetPosition()
    })

    this._context.ipc.onCall(this._namespace, 'repositionWindowIfInvisible', () => {
      this.repositionWindowIfInvisible()
    })

    this._context.ipc.onCall(this._namespace, 'downloadUrl', (event, url: string) => {
      const sender = event.sender
      sender.downloadURL(url)
    })

    this._context.ipc.onCall(
      this._namespace,
      'setIgnoreMouseEvents',
      (_, ignore, options: IgnoreMouseEventsOptions) => {
        this._window?.setIgnoreMouseEvents(ignore, options)
      }
    )
  }

  protected _baseWindowObservations() {
    this._context.mobxUtils.reaction(
      () => this.settings.opacity,
      (o) => {
        this._window?.setOpacity(o)
      },
      { fireImmediately: true }
    )

    this._context.mobxUtils.reaction(
      () => this.settings.pinned,
      (pinned) => {
        this._window?.setAlwaysOnTop(pinned, 'screen-saver')
      },
      { fireImmediately: true }
    )

    this._context.mobxUtils.reaction(
      () => this.state.trackedBounds,
      (bounds) => {
        if (bounds) {
          this._settingService._saveToStorage('trackedBounds', bounds, { delay: 1000 })
        }
      },
      { equals: comparer.shallow }
    )

    this._context.mobxUtils.reaction(
      () => this._windowManager.settings.contentProtection,
      (enabled) => {
        this._window?.setContentProtection(enabled)
      },
      { fireImmediately: true }
    )
  }

  protected _createWindow() {
    const { webPreferences, ...rest } = this._config.browserWindowOptions || {}

    runInAction(() => this._releasedBox.set(false))

    this._window = new BrowserWindow({
      width: this._config.baseWidth,
      height: this._config.baseHeight,
      minWidth: this._config.minWidth,
      minHeight: this._config.minHeight,
      fullscreenable: false,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        // 1.6.60：开启渲染进程沙箱（preload 只用 contextBridge / @electron-toolkit/preload / process.argv）
        sandbox: true,
        spellcheck: false,
        partition: this._partition,
        backgroundThrottling: false,
        additionalArguments: [`--akari-window-type=${this._namespaceSuffix}`],
        ...webPreferences
      },
      ...rest
    })

    this._window.once('ready-to-show', () => {
      this._logger.info(`BrowserWindow ready-to-show (${this._namespace})`)

      if (this._forceReadyTimerId) {
        clearTimeout(this._forceReadyTimerId)
        this._forceReadyTimerId = null
      }
      runInAction(() => (this.state.ready = true))

      if (this._window && this._config.repositionWindowIfInvisible) {
        repositionWindowIfInvisible(this._window)
      }
    })

    runInAction(() => {
      this.state.show = this._config.browserWindowOptions?.show ?? true

      // type guard
      if (!this._window) {
        return
      }

      if (this._window.isMinimized()) {
        this.state.status = 'minimized'
      } else {
        this.state.status = 'normal'
      }
    })

    this._window.webContents.on('before-input-event', (event, input) => {
      if (
        (input.control && input.key.toLowerCase() === 'w') ||
        (input.control && input.key.toLowerCase() === 'r') ||
        (input.meta && input.key.toLowerCase() === 'r')
      ) {
        event.preventDefault()
      }
    })

    this._window.setContentProtection(this._windowManager.settings.contentProtection)
    this._window.setOpacity(this.settings.opacity)
    this._window.setAlwaysOnTop(this.settings.pinned, 'screen-saver')

    runInAction(() => (this.state.focus = this._window!.isFocused() ? 'focused' : 'blurred'))

    if (this.state.trackedBounds) {
      if (this._config.rememberPosition && this._config.rememberSize) {
        this._window.setContentBounds(this.state.trackedBounds)
      } else if (this._config.rememberPosition) {
        this._window.setPosition(this.state.trackedBounds.x, this.state.trackedBounds.y)
      } else if (this._config.rememberSize) {
        this._window.setContentSize(this.state.trackedBounds.width, this.state.trackedBounds.height)
        this._window.center()
      }
    }

    this._window.webContents.on('dom-ready', () => {
      this._logger.info(`WebContents dom-ready (${this._namespace})`)
    })

    this._window.webContents.on('did-finish-load', () => {
      this._window?.webContents.setZoomFactor(1.0)

      this._logger.info(`WebContents did-finish-load (${this._namespace})`)

      if (this._forceReadyTimerId) {
        clearTimeout(this._forceReadyTimerId)
        this._forceReadyTimerId = null
      }

      if (this.state.ready) {
        return
      }

      this._forceReadyTimerId = setTimeout(() => {
        this._logger.warn(`WebContents force-ready (${this._namespace})`)
        runInAction(() => (this.state.ready = true))
      }, 5000)
    })

    this._window.webContents.on(
      'did-fail-load',
      (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
        this._logger.error(`WebContents did-fail-load (${this._namespace})`, {
          errorCode,
          errorDescription,
          validatedURL,
          isMainFrame
        })
      }
    )

    this._window.webContents.on('render-process-gone', (_event, details) => {
      this._logger.warn(`WebContents render-process-gone (${this._namespace})`, details)
    })

    this._window.on('unresponsive', () => {
      this._logger.warn(`BrowserWindow unresponsive (${this._namespace})`)
    })

    this._window.on('responsive', () => {
      this._logger.info(`BrowserWindow responsive (${this._namespace})`)
    })

    this._window.webContents.setWindowOpenHandler((details) => {
      dialog
        .showMessageBox(this._window!, {
          type: 'question',
          buttons: [i18next.t('yes', { ns: 'common' }), i18next.t('no', { ns: 'common' })],
          defaultId: 0,
          title: i18next.t('confirm', { ns: 'common' }),
          message: i18next.t('windowOpenHandler.toExternalLink', {
            target: new URL(details.url).origin
          }),
          detail: details.url
        })
        .then((r) => {
          if (r.response === 0) {
            shell.openExternal(details.url)
          }
        })

      return { action: 'deny' }
    })

    this._window.on('unmaximize', () => {
      runInAction(() => (this.state.status = 'normal'))
    })

    this._window.on('maximize', () => {
      runInAction(() => (this.state.status = 'maximized'))
    })

    this._window.on('minimize', () => {
      runInAction(() => (this.state.status = 'minimized'))
    })

    this._window.on('restore', () => {
      runInAction(() => (this.state.status = 'normal'))
    })

    this._window.on('focus', () => {
      runInAction(() => (this.state.focus = 'focused'))
    })

    this._window.on('blur', () => {
      runInAction(() => (this.state.focus = 'blurred'))
    })

    this._window.on('show', () => {
      this._logger.info(`BrowserWindow show (${this._namespace})`)
      runInAction(() => (this.state.show = true))
      this._clearIdleReleaseTimer()
    })

    this._window.on('hide', () => {
      this._logger.info(`BrowserWindow hide (${this._namespace})`)
      runInAction(() => (this.state.show = false))
      this._scheduleIdleRelease()
    })

    this._window.on('closed', () => {
      this._logger.info(`BrowserWindow closed (${this._namespace})`)
      runInAction(() => (this.state.ready = false))
      this._window = null
    })

    const saveBounds = () => {
      if (!this._window) {
        return
      }

      if (
        !this._window.isMinimized() &&
        !this._window.isMaximized() &&
        !this._window.isFullScreen()
      ) {
        const bounds = this._window.getContentBounds()
        runInAction(() => (this.state.trackedBounds = bounds))
      }
    }

    this._window.on('move', () => {
      saveBounds()
    })

    this._window.on('resize', () => {
      saveBounds()
    })

    this._window.on('page-title-updated', (e) => e.preventDefault())

    this._window.on('close', (e) => {
      this.handleClose(e)
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      if (typeof this._config.htmlEntry !== 'string') {
        this._window.loadURL(
          `${process.env['ELECTRON_RENDERER_URL']}/${this._config.htmlEntry.path}#${this._config.htmlEntry.hash}`
        )
      } else {
        this._window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/${this._config.htmlEntry}`)
      }
    } else {
      if (typeof this._config.htmlEntry !== 'string') {
        this._window.loadFile(path.join(__dirname, `../renderer/${this._config.htmlEntry.path}`), {
          hash: this._config.htmlEntry.hash
        })
      } else {
        this._window.loadFile(path.join(__dirname, `../renderer/${this._config.htmlEntry}`))
      }
    }

    this._window.webContents.session.on('will-download', (_event, item) => {
      const filename = item.getFilename()
      const url = item.getURL()
      const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

      item.setSaveDialogOptions({
        title: i18next.t('window-manager-main.download.dialogTitle'),
        defaultPath: path.join(app.getPath('downloads'), filename),
        buttonLabel: i18next.t('window-manager-main.download.dialogButtonLabel')
      })

      runInAction(() => {
        this._windowManager.state.addDownloadTask({
          id: taskId,
          filename,
          url,
          savePath: '',
          receivedBytes: 0,
          totalBytes: item.getTotalBytes(),
          state: 'progressing',
          startTime: Date.now()
        })
      })

      item.on('updated', (_e, state) => {
        if (state === 'progressing') {
          const received = item.getReceivedBytes()
          const total = item.getTotalBytes()

          runInAction(() => {
            this._windowManager.state.updateDownloadTask(taskId, {
              receivedBytes: received,
              totalBytes: total,
              state: 'progressing'
            })
          })
        }
      })

      item.once('done', (_e, state) => {
        const endTime = Date.now()
        const savePath = item.getSavePath()

        if (state === 'completed') {
          this._logger.info(`Download completed: ${savePath}`)
        } else {
          this._logger.info(`Download ended with state: ${state}`)
        }

        runInAction(() => {
          this._windowManager.state.updateDownloadTask(taskId, {
            state: state as 'completed' | 'interrupted' | 'cancelled',
            savePath,
            endTime,
            receivedBytes: item.getReceivedBytes(),
            totalBytes: item.getTotalBytes()
          })
        })
      })
    })

    this._logger.info(`Create ${this._namespace}`)
  }

  setOpacity(opacity: number) {
    runInAction(() => {
      this.settings.opacity = opacity
    })
  }

  setPinned(pinned: boolean) {
    runInAction(() => {
      this.settings.pinned = pinned
    })
  }

  createWindow() {
    if (!this._window || this._window.isDestroyed()) {
      this._createWindow()
    }
  }

  /** 渲染进程是否处于已释放状态（下次显示时重建） */
  get isReleased() {
    return this._releasedBox.get()
  }

  /**
   * 1.6.62：按需创建。窗口还没创建时只做标记，等第一次 show / showOrRestore 才真正创建
   */
  markReleased() {
    if (!this._window || this._window.isDestroyed()) {
      runInAction(() => this._releasedBox.set(true))
    }
  }

  /**
   * 1.6.62：销毁不可见的窗口以释放渲染进程内存，下次显示时自动重建。
   * 用 destroy() 而不是 close()，不会触发 close 事件（主窗口的 close 会退出程序）
   */
  releaseRenderer(reason = 'idle', force = false) {
    this._clearIdleReleaseTimer()
    const w = this._window
    if (!w || w.isDestroyed()) {
      return
    }

    if (!force && w.isVisible() && !w.isMinimized()) {
      return
    }

    if (!this.canReleaseRenderer()) {
      return
    }

    this._logger.info(`Release renderer (${this._namespace}, ${reason})`)
    runInAction(() => this._releasedBox.set(true))
    this._pendingShow = null
    w.destroy()
  }

  /** 子类可以覆盖：某些时候（比如有下载任务）不允许释放 */
  protected canReleaseRenderer() {
    return !this._context.shared.global.isReadyToQuit
  }

  protected _scheduleIdleRelease() {
    const ms = this._config.idleReleaseMs
    if (!ms) {
      return
    }

    this._scheduleRelease(ms, 'idle')
  }

  /** 延迟释放；force 为 true 时即使窗口可见也释放（用于离开对局后的游戏内小窗） */
  protected _scheduleRelease(ms: number, reason: string, force = false) {
    this._clearIdleReleaseTimer()
    this._idleReleaseTimer = setTimeout(() => {
      this._idleReleaseTimer = null
      const w = this._window
      if (w && !w.isDestroyed() && (force || !w.isVisible())) {
        this.releaseRenderer(reason, force)
      }
    }, ms)
  }

  /**
   * 1.6.62：是否离对局还远（未连接客户端，或在大厅/排队），且没开云顶独立客户端。
   * 游戏内小窗在这种时候可以释放，进入选人后再重建
   */
  protected _isAwayFromGame(): boolean {
    if (this._windowManager.state?.tftClientRunning) {
      return false
    }

    if (this._leagueClient.state?.connectionState !== 'connected') {
      return true
    }

    const phase = this._leagueClient.data?.gameflow?.phase
    return !phase || AWAY_FROM_GAME_PHASES.has(phase)
  }

  protected _clearIdleReleaseTimer() {
    if (this._idleReleaseTimer) {
      clearTimeout(this._idleReleaseTimer)
      this._idleReleaseTimer = null
    }
  }

  /**
   * 显示前的检查：窗口已释放就重建并等 ready 后再显示。
   * 返回 true 表示调用方不用再继续（没有窗口，或者正在等待重建完成）
   */
  private _deferShowIfNeeded(inactive: boolean) {
    const w = this._window
    if (!w || w.isDestroyed()) {
      if (!this._releasedBox.get()) {
        return true
      }

      this._pendingShow = { inactive }
      this._createWindow()
      return true
    }

    if (this._pendingShow && !this.state.ready) {
      this._pendingShow = { inactive }
      return true
    }

    return false
  }

  // 以原生窗口的可见性为准（LeagueAkari 1311c20 / 9169a98，MIT）：state.show 只靠 show/hide 事件更新，
  // 最小化、被外部隐藏（如 elevate.exe 以 SW_HIDE 启动）时会和实际不一致，导致 show() 什么都不做
  showOrRestore(inactive = false) {
    if (this._deferShowIfNeeded(inactive) || !this._window) {
      return
    }

    if (this._window.isMinimized()) {
      this._window.restore()
      if (!inactive) {
        this._window.focus()
      }
      this._syncShowStateFromWindow()
      return
    }

    const nativeVisible = this._window.isVisible()
    if (!this.state.show || !nativeVisible) {
      if (this.state.show !== nativeVisible) {
        this._logger.warn(
          `Window visibility state mismatch (${this._namespace}): state.show=${this.state.show}, nativeVisible=${nativeVisible}; reissuing show`
        )
      }
      if (inactive) {
        this._window.showInactive()
      } else {
        this._window.show()
      }
      this._syncShowStateFromWindow()
      return
    }

    if (!inactive) {
      this._window.focus()
    }
    this._syncShowStateFromWindow()
  }

  show(inactive = false) {
    if (this._deferShowIfNeeded(inactive) || !this._window) {
      return
    }

    if (this._window.isMinimized()) {
      this._window.restore()
      if (!inactive) {
        this._window.focus()
      }
      this._syncShowStateFromWindow()
      return
    }

    const nativeVisible = this._window.isVisible()
    if (!this.state.show || !nativeVisible) {
      if (this.state.show !== nativeVisible) {
        this._logger.warn(
          `Window visibility state mismatch (${this._namespace}): state.show=${this.state.show}, nativeVisible=${nativeVisible}; reissuing show`
        )
      }
      if (inactive) {
        this._window.showInactive()
      } else {
        this._window.show()
      }
      this._syncShowStateFromWindow()
    }
  }

  hide() {
    if (!this._window) {
      return
    }

    if (this._window.isVisible() || this._window.isMinimized()) {
      this._window.hide()
    }

    this._syncShowStateFromWindow()
  }

  private _syncShowStateFromWindow() {
    if (!this._window) {
      return
    }

    const show = this._window.isVisible()
    if (this.state.show !== show) {
      runInAction(() => (this.state.show = show))
    }
  }

  /**
   * 隐藏窗口或真正关闭窗口
   *
   * @param trueClose 否则为 hide
   */
  close(trueClose = false) {
    if (trueClose) {
      this._clearIdleReleaseTimer()
      this._pendingShow = null
      runInAction(() => this._releasedBox.set(false))
    }

    if (this._window) {
      this._trueClose = trueClose
      this._window.close()
      this._trueClose = false
    }
  }

  resetPosition() {
    if (this._window) {
      this._window.center()
    }

    this._logger.info(`Reset ${this._namespace} position to main display center`)
  }

  repositionWindowIfInvisible() {
    if (this._window) {
      repositionWindowIfInvisible(this._window)
    }

    this._logger.info(`Reposition ${this._namespace} window if invisible`)
  }

  toggleDevtools() {
    this._window?.webContents.toggleDevTools()
  }

  toggleMinimizedAndFocused() {
    if (!this._window && this.isReleased) {
      this.showOrRestore()
      return
    }

    if (this._window) {
      if (!this.state.show) {
        this._window.show()
        this._window.focus()
        return
      }

      if (this._window.isMinimized()) {
        this._window.restore()
        this._window.focus()
      } else {
        this._window.minimize()
      }
    }
  }

  protected getStatePropKeys(): readonly Paths<TState>[] {
    return []
  }

  protected getSettingPropKeys(): readonly Paths<TSettings>[] {
    return []
  }

  /**
   * 默认的关闭行为是隐藏窗口
   */
  protected handleClose(e: Event) {
    if (this._trueClose || this._context.shared.global.isReadyToQuit) {
      return
    }

    e.preventDefault()
    this.hide()
  }

  async onInit() {
    await this._settingService.applyToState()

    this._protocol.registerPartition(this._partition)

    // @ts-ignore
    this._context.mobxUtils.propSync(this._namespace, 'state', this.state, [
      'focus',
      'ready',
      'status',
      'show',
      'trackedBounds',
      ...this.getStatePropKeys()
    ])

    // @ts-ignore
    this._context.mobxUtils.propSync(this._namespace, 'settings', this.settings, [
      'opacity',
      'pinned',
      ...this.getSettingPropKeys()
    ])

    const bounds = await this._settingService._getFromStorage('trackedBounds')
    if (bounds) {
      runInAction(() => (this.state.trackedBounds = bounds))
    }

    this._baseWindowIpcCall()
    this._baseWindowObservations()

    // 1.6.62：重建完成后补上之前请求的显示
    this._context.mobxUtils.reaction(
      () => this.state.ready,
      (ready) => {
        if (ready && this._pendingShow) {
          const { inactive } = this._pendingShow
          this._pendingShow = null
          this.showOrRestore(inactive)
        }
      }
    )
  }

  async onDispose() {
    this._clearIdleReleaseTimer()

    if (this._forceReadyTimerId) {
      clearTimeout(this._forceReadyTimerId)
      this._forceReadyTimerId = null
    }
  }

  async onFinish() {}
}
