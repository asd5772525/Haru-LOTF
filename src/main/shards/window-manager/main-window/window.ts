import { wasRelaunchedAsAdministrator } from '@main/administrator-relaunch'
import icon from '@resources/HARU_ICON.ico?asset&asarUnpack'
import { Event } from 'electron'
import { comparer } from 'mobx'
import { z } from 'zod'

import { BaseAkariWindow } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { MainWindowSettings, MainWindowState } from './state'

export class AkariMainWindow extends BaseAkariWindow<MainWindowState, MainWindowSettings> {
  static readonly NAMESPACE_SUFFIX = 'main-window'
  static readonly HTML_ENTRY = 'main-window.html'
  static readonly TITLE = 'Haru-LOTF'
  static readonly BASE_WIDTH = 1500
  static readonly BASE_HEIGHT = 860
  static readonly MIN_WIDTH = 840
  static readonly MIN_HEIGHT = 600

  private _nextCloseAction: string | null = null

  /** 1.6.62：客户端连上时在后台静默重建主窗口（不弹出），让主窗口里的自动功能继续工作 */
  private _silentRecreate = false

  /** 1.6.62：主窗口隐藏到托盘 10 分钟后，若客户端未连接，释放渲染进程 */
  static readonly IDLE_RELEASE_MS = 10 * 60 * 1000

  constructor(_context: WindowManagerMainContext) {
    const state = new MainWindowState()
    const settings = new MainWindowSettings()

    super(_context, AkariMainWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: AkariMainWindow.BASE_WIDTH,
      baseHeight: AkariMainWindow.BASE_HEIGHT,
      minWidth: AkariMainWindow.MIN_WIDTH,
      minHeight: AkariMainWindow.MIN_HEIGHT,
      htmlEntry: AkariMainWindow.HTML_ENTRY,
      rememberPosition: true,
      rememberSize: true,
      repositionWindowIfInvisible: true,
      settingSchema: {
        closeAction: {
          default: settings.closeAction,
          schema: z.enum(['minimize-to-tray', 'quit', 'ask'])
        }
      },
      browserWindowOptions: {
        title: AkariMainWindow.TITLE,
        icon: icon,
        show: false,
        frame: false,
        fullscreenable: false,
        maximizable: true,
        titleBarStyle: 'hidden',
        trafficLightPosition: {
          x: 4,
          y: 12
        }
      },
      idleReleaseMs: AkariMainWindow.IDLE_RELEASE_MS
    })
  }

  private _watchMainWindow() {
    let handledElevatedRelaunch = false

    this._mobxUtils.reaction(
      () => this.state.ready,
      (ready) => {
        if (ready) {
          if (this._silentRecreate) {
            this._silentRecreate = false
            return
          }

          this.showOrRestore()
          if (!handledElevatedRelaunch && wasRelaunchedAsAdministrator()) {
            handledElevatedRelaunch = true
            // elevate.exe 以 SW_HIDE 启动目标，Chromium 第一次 show 后可能报告可见但窗口其实还隐藏着；
            // 先 hide 再 show 才能恢复（LeagueAkari 17178c9）
            this.hide()
            this.showOrRestore()
          }
        }
      }
    )

    this._mobxUtils.reaction(
      () => [this._windowManager.settings.backgroundMaterial, this.state.ready] as const,
      ([material, ready]) => {
        if (ready) {
          this._window?.setBackgroundMaterial(
            this._windowManager._settingToNativeBackgroundMaterial(material)
          )
        }
      },
      { fireImmediately: true, equals: comparer.shallow }
    )

    this._mobxUtils.reaction(
      () => this._context.selfUpdate.state.updateProgressInfo,
      (info) => {
        if (!this._window) {
          return
        }

        if (!info) {
          this._window.setProgressBar(-1)
          return
        }

        switch (info.phase) {
          case 'downloading':
            this._window.setProgressBar(info.downloadingProgress)
            break
          case 'download-failed':
            this._window.setProgressBar(info.downloadingProgress, { mode: 'error' })
            break
          default:
            this._window.setProgressBar(-1)
        }
      }
    )
  }

  /**
   * 1.6.62：主窗口里有选人自动配装、对局自动跳转等功能跑在渲染进程，
   * 所以只在客户端未连接时释放；客户端连上后在后台静默重建
   */
  private _watchRendererRelease() {
    this._mobxUtils.reaction(
      () => this._leagueClient.state.connectionState,
      (state) => {
        if (state === 'connected') {
          this._clearIdleReleaseTimer()
          if (this.isReleased) {
            this._logger.info('League client connected, recreating main window in background')
            this._silentRecreate = true
            this.createWindow()
          }
        } else if (this._window && !this._window.isDestroyed() && !this._window.isVisible()) {
          this._scheduleIdleRelease()
        }
      }
    )
  }

  protected override canReleaseRenderer() {
    if (!super.canReleaseRenderer()) {
      return false
    }

    if (this._leagueClient.state.connectionState === 'connected') {
      return false
    }

    if (this._context.selfUpdate.state.updateProgressInfo) {
      return false
    }

    return !this._windowManager.state.downloadTasks.some((t) => t.state === 'progressing')
  }

  override showOrRestore(inactive = false) {
    this._silentRecreate = false
    super.showOrRestore(inactive)
  }

  override show(inactive = false) {
    this._silentRecreate = false
    super.show(inactive)
  }

  private _registerMainWindowIpcHandlers() {
    this._ipc.onCall(this._namespace, 'closeMainWindow', async (_, strategy) => {
      this._nextCloseAction = strategy
      this._window?.close()
    })

    // 1.6.46：大厅助手等其它窗口 → 打开主窗口并跳到某个页面
    this._ipc.onCall(this._namespace, 'navigate', async (_, to: unknown) => {
      this.showOrRestore()
      this._ipc.sendEvent(this._namespace, 'navigate', to)
    })

    this._ipc.onCall(this._namespace, 'closeMainWindowForce', async () => {
      this.close(true)
    })

    this._ipc.onCall(
      this._namespace,
      'setTrafficLightPosition',
      async (_, x: number, y: number) => {
        if (process.platform !== 'darwin') {
          return
        }

        this._window?.setWindowButtonPosition({ x, y })
      }
    )
  }

  protected override handleClose(event: Event) {
    if (this._trueClose || this._context.shared.global.isReadyToQuit) {
      this.emit('main-window-close')
      return
    }

    const s = this._nextCloseAction || this.settings.closeAction

    if (s === 'minimize-to-tray' || process.platform === 'darwin') {
      event.preventDefault()
      this._window?.hide()
    } else if (s === 'ask') {
      event.preventDefault()

      if (!this.state.show) {
        this._window?.show()
      }

      this._context.ipc.sendEvent(this._namespace, 'close-asking')
      this.showOrRestore()
    } else {
      this.close(true)
    }

    this._nextCloseAction = null
  }

  protected override getSettingPropKeys() {
    return ['closeAction'] as const
  }

  override async onInit() {
    await super.onInit()

    this._watchMainWindow()
    this._watchRendererRelease()
    this._registerMainWindowIpcHandlers()
  }
}
