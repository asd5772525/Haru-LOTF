import { i18next } from '@main/i18n'
import icon from '@resources/HARU_ICON.ico?asset&asarUnpack'
import { Notification } from 'electron'
import { comparer, computed } from 'mobx'
import { z } from 'zod'

import { BaseAkariWindow } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { repositionToAlignLeagueClientUx } from '../window-position-service'
import { AuxWindowSettings, AuxWindowState } from './state'

export class AkariAuxWindow extends BaseAkariWindow<AuxWindowState, AuxWindowSettings> {
  static readonly NAMESPACE_SUFFIX = 'aux-window'
  static readonly HTML_ENTRY = 'aux-window.html'
  static readonly TITLE = 'Mini Akari'
  static readonly BASE_WIDTH = 340
  static readonly BASE_HEIGHT = 420
  static readonly MIN_WIDTH = 340
  static readonly MIN_HEIGHT = 420

  static readonly QUICK_CLOSE_TIP_STORAGE_KEY = 'quickCloseTip'

  constructor(_context: WindowManagerMainContext) {
    const state = new AuxWindowState()
    const settings = new AuxWindowSettings()

    super(_context, AkariAuxWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: AkariAuxWindow.BASE_WIDTH,
      baseHeight: AkariAuxWindow.BASE_HEIGHT,
      minWidth: AkariAuxWindow.MIN_WIDTH,
      minHeight: AkariAuxWindow.MIN_HEIGHT,
      htmlEntry: AkariAuxWindow.HTML_ENTRY,
      rememberPosition: true,
      rememberSize: true,
      repositionWindowIfInvisible: true,
      settingSchema: {
        enabled: { default: settings.enabled, schema: z.boolean() },
        autoShow: { default: settings.autoShow, schema: z.boolean() },
        showSkinSelector: { default: settings.showSkinSelector, schema: z.boolean() },
        region: { default: settings.region, schema: z.string().nullable() }
      },
      browserWindowOptions: {
        title: AkariAuxWindow.TITLE,
        icon: icon,
        show: false,
        frame: false,
        fullscreenable: false,
        maximizable: false,
        titleBarStyle: 'hidden',
        trafficLightPosition: { x: 8, y: 8 },
        webPreferences: {
          // 1.6.62：Mini 窗口只是界面，隐藏/被遮挡时允许节流
          backgroundThrottling: true
        }
      },
      // 1.6.62：隐藏 5 分钟后释放渲染进程
      idleReleaseMs: 5 * 60 * 1000
    })
  }

  private _watchAuxWindow() {
    const showTiming = computed(() => {
      if (!this.settings.autoShow) {
        return 'ignore'
      }

      // 1.6.62：窗口按需创建 / 闲置释放后 ready 为 false，此时仍按阶段决定是否弹出（弹出时自动重建）
      if (!this.state.ready && !this.isReleased) {
        return 'ignore'
      }

      const phase = this._leagueClient.data.gameflow.phase
      // 开着云顶独立客户端时，LOL 客户端里挂着的房间不是用户正在玩的，不弹 Mini 窗口；
      // 真的在 LOL 里排队/确认/选人时照常弹
      if (this._windowManager.state.tftClientRunning && phase === 'Lobby') {
        return 'hide'
      }

      switch (phase) {
        case 'ChampSelect':
          if (this._leagueClient.data.champSelect.session?.isSpectating) {
            return 'ignore'
          }
        case 'Lobby':
        case 'Matchmaking':
        case 'ReadyCheck':
          return 'show'
      }

      return 'hide'
    })

    // normally show & hide
    this._mobxUtils.reaction(
      () => showTiming.get(),
      (timing) => {
        if (timing === 'ignore') {
          return
        }

        if (timing === 'show') {
          // 自动弹出时不抢前台（不打断游戏客户端/选人界面的键盘输入）
          this.showOrRestore(true)
        } else {
          this.hide()
        }
      },
      { fireImmediately: true }
    )

    this._mobxUtils.reaction(
      () => [this.settings.enabled, this._windowManager.state.isManagerFinishedInit] as const,
      ([enabled, finishedInit]) => {
        if (!finishedInit) {
          return
        }

        if (enabled) {
          // 1.6.62：不在启动时创建，第一次需要显示时再创建
          this.markReleased()
        } else {
          this.close(true)
        }
      },
      { fireImmediately: true, delay: 500, equals: comparer.shallow }
    )

    this._mobxUtils.reaction(
      () => this._leagueClient.state.connectionState,
      (state) => {
        if (state !== 'connected') {
          this.hide()
        }
      }
    )

    // 快速关闭会提供提示
    this._settingService._getFromStorage(AkariAuxWindow.QUICK_CLOSE_TIP_STORAGE_KEY).then((tip) => {
      if (!tip) {
        let _lastShow = -Infinity
        let inARow = 0
        let cb: Function | null = null
        cb = this._mobxUtils.reaction(
          () => this.state.show,
          (show) => {
            if (show) {
              _lastShow = Date.now()
            } else {
              if (Date.now() - _lastShow < 1000) {
                inARow++

                if (inARow < 5) {
                  return
                }

                new Notification({
                  title: i18next.t('window-manager-main.aux-window.quickClose.title'),
                  body: i18next.t('window-manager-main.aux-window.quickClose.body'),
                  icon: icon
                }).show()

                this._settingService._saveToStorage(
                  AkariAuxWindow.QUICK_CLOSE_TIP_STORAGE_KEY,
                  true
                )
                cb?.()
              } else {
                inARow = 0
              }
            }
          }
        )
      }
    })

    this._ipc.onCall(this._namespace, 'repositionToAlignLeagueClientUx', (_, placement) => {
      if (this._window) {
        repositionToAlignLeagueClientUx(this._window, placement)
      }
    })
  }

  override async onInit() {
    await super.onInit()

    this._watchAuxWindow()
  }

  protected override getSettingPropKeys() {
    return ['enabled', 'autoShow', 'showSkinSelector', 'region'] as const
  }
}
