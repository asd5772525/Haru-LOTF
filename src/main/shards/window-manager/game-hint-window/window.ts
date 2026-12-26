import icon from '@resources/HARU_ICON.ico?asset&asarUnpack'
import { GAME_HINT_PREVIEW, buildGameHint } from '@shared/haru/game-hint'
import { screen } from 'electron'
import { comparer, computed } from 'mobx'
import { z } from 'zod'

import { BaseAkariWindow, GAME_WINDOW_RELEASE_DELAY_MS } from '../base-akari-window'
import type { WindowManagerMainContext } from '../context'
import { GameHintWindowSettings, GameHintWindowState } from './state'

/**
 * 1.6.65：对局内提示。
 * - 只在自己阵亡时出现（复活就收起），打团、对线时什么都不显示、不出声
 * - 鼠标穿透、不抢焦点，贴在右下角小地图上方
 * - 数据只来自官方 Live Client Data API（127.0.0.1:2999），不读游戏内存
 * - 游戏「全屏（独占）」模式下任何置顶窗口都显示不出来，需要「无边框」模式
 */
export class AkariGameHintWindow extends BaseAkariWindow<
  GameHintWindowState,
  GameHintWindowSettings
> {
  static readonly NAMESPACE_SUFFIX = 'game-hint-window'
  static readonly HTML_ENTRY = 'game-hint-window.html'
  static readonly TITLE = 'Haru Hint'
  static readonly WIDTH = 300
  static readonly HEIGHT = 168
  /** 阵亡期间 1 秒一次（倒计时要准），活着时 3 秒一次（只为发现阵亡） */
  static readonly POLL_DEAD_MS = 1000
  static readonly POLL_ALIVE_MS = 3000
  static readonly PREVIEW_MS = 6000

  private _pollTimer: NodeJS.Timeout | null = null
  private _previewTimer: NodeJS.Timeout | null = null
  private _polling = false

  constructor(_context: WindowManagerMainContext) {
    const state = new GameHintWindowState()
    const settings = new GameHintWindowSettings()

    super(_context, AkariGameHintWindow.NAMESPACE_SUFFIX, state, settings, {
      baseWidth: AkariGameHintWindow.WIDTH,
      baseHeight: AkariGameHintWindow.HEIGHT,
      minWidth: AkariGameHintWindow.WIDTH,
      minHeight: AkariGameHintWindow.HEIGHT,
      htmlEntry: AkariGameHintWindow.HTML_ENTRY,
      rememberPosition: false,
      rememberSize: false,
      settingSchema: {
        pinned: { default: settings.pinned, schema: z.boolean(), transform: () => true },
        enabled: { default: settings.enabled, schema: z.boolean() },
        showThreat: { default: settings.showThreat, schema: z.boolean() },
        showAntiHeal: { default: settings.showAntiHeal, schema: z.boolean() },
        showEvent: { default: settings.showEvent, schema: z.boolean() }
      },
      browserWindowOptions: {
        title: AkariGameHintWindow.TITLE,
        icon,
        show: false,
        frame: false,
        resizable: false,
        focusable: false,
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
        webPreferences: { backgroundThrottling: true }
      }
    })
  }

  /** 置顶 + 鼠标穿透 + 放到右下角小地图上方 */
  private _applyOverlay() {
    const w = this._window
    if (!w || w.isDestroyed()) return
    w.setSkipTaskbar(true)
    w.setAlwaysOnTop(true, 'screen-saver', 1)
    w.setIgnoreMouseEvents(true)
    try {
      const wa = screen.getPrimaryDisplay().workArea
      const x = Math.round(wa.x + wa.width - AkariGameHintWindow.WIDTH - 24)
      const y = Math.round(
        wa.y + wa.height - AkariGameHintWindow.HEIGHT - Math.min(340, wa.height * 0.32)
      )
      w.setBounds({ x, y, width: AkariGameHintWindow.WIDTH, height: AkariGameHintWindow.HEIGHT })
    } catch {
      // 拿不到屏幕信息就用默认位置
    }
  }

  private _inGame = computed(() => {
    const session = this._leagueClient.data?.gameflow?.session
    return session?.phase === 'InProgress'
  })

  private _schedulePoll(ms: number) {
    if (this._pollTimer) clearTimeout(this._pollTimer)
    this._pollTimer = setTimeout(() => void this._poll(), ms)
  }

  private _stopPoll() {
    if (this._pollTimer) clearTimeout(this._pollTimer)
    this._pollTimer = null
    this._polling = false
    if (!this.state.preview) this.state.setHint(null)
  }

  private async _poll() {
    if (!this._polling) return
    let next = AkariGameHintWindow.POLL_ALIVE_MS
    try {
      const { data } = await this._gameClient.api.getAllGameData()
      const hint = buildGameHint(data)
      if (this.state.preview) {
        // 预览期间不覆盖
      } else if (hint?.dead) {
        this.state.setHint(hint)
        next = AkariGameHintWindow.POLL_DEAD_MS
      } else {
        this.state.setHint(null)
      }
    } catch {
      // 读取界面还没起来（读条中）或游戏已关：静默，继续等
      if (!this.state.preview) this.state.setHint(null)
    }
    if (this._polling) this._schedulePoll(next)
  }

  private _watch() {
    this._mobxUtils.reaction(
      () => this.state.ready,
      (ready) => {
        if (ready) {
          this._applyOverlay()
          this._window?.on('show', () => this._applyOverlay())
        }
      },
      { fireImmediately: true }
    )

    // 窗口生命周期：对局附近才保留，离开对局 2 分钟后释放（与 1.6.62 其它游戏内小窗一致）
    this._mobxUtils.reaction(
      () =>
        [
          this.settings.enabled,
          this._windowManager.state.isManagerFinishedInit,
          this._isAwayFromGame()
        ] as const,
      ([enabled, finishedInit, away]) => {
        if (!finishedInit) return
        if (!enabled) {
          this.close(true)
          return
        }
        if (away) {
          if (this._window)
            this._scheduleRelease(GAME_WINDOW_RELEASE_DELAY_MS, 'away-from-game', true)
          else this.markReleased()
        } else {
          this._clearIdleReleaseTimer()
          this.createWindow()
        }
      },
      { fireImmediately: true, equals: comparer.shallow, delay: 500 }
    )

    // 对局中才轮询
    this._mobxUtils.reaction(
      () => this.settings.enabled && this._inGame.get(),
      (should) => {
        if (should) {
          if (!this._polling) {
            this._polling = true
            this._schedulePoll(0)
          }
        } else {
          this._stopPoll()
        }
      },
      { fireImmediately: true }
    )

    // 有卡片就显示（不抢焦点），没有就收起；渲染端负责淡入淡出
    this._mobxUtils.reaction(
      () => this.state.hint !== null,
      (has) => {
        if (has) this.show(true)
        else this.hide()
      },
      { fireImmediately: true }
    )
  }

  private _registerIpc() {
    this._ipc.onCall(this._namespace, 'preview', () => {
      if (this._previewTimer) clearTimeout(this._previewTimer)
      this.createWindow()
      this.state.setHint(GAME_HINT_PREVIEW, true)
      this._previewTimer = setTimeout(() => {
        this._previewTimer = null
        this.state.setHint(null)
      }, AkariGameHintWindow.PREVIEW_MS)
    })
  }

  override async onInit() {
    await super.onInit()
    this._registerIpc()
    this._watch()
  }

  override show(_inactive = false) {
    super.show(true)
    this._applyOverlay()
  }

  override showOrRestore(_inactive = false) {
    super.showOrRestore(true)
    this._applyOverlay()
  }

  protected override getStatePropKeys() {
    return ['hint', 'preview'] as const
  }

  protected override getSettingPropKeys() {
    return ['enabled', 'showThreat', 'showAntiHeal', 'showEvent'] as const
  }
}
