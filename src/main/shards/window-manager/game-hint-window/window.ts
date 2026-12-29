import icon from '@resources/HARU_ICON.ico?asset&asarUnpack'
import { GAME_HINT_PREVIEW, OPENING_PLAN_SECONDS, buildGameHint } from '@shared/haru/game-hint'
import {
  HINT_POLL_ALIVE_MS,
  HINT_POLL_DEAD_MS,
  deadPollDelay,
  respawnTimePoint,
  shouldPollGameHint
} from '@shared/haru/game-hint-poll'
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
  static readonly WIDTH = 360
  static readonly HEIGHT = 176
  /** 阵亡期间 1 秒一次（倒计时要准），活着时 3 秒一次（只为发现阵亡） */
  static readonly POLL_DEAD_MS = HINT_POLL_DEAD_MS
  static readonly POLL_ALIVE_MS = HINT_POLL_ALIVE_MS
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
        showEvent: { default: settings.showEvent, schema: z.boolean() },
        posX: { default: settings.posX, schema: z.number().nullable() },
        posY: { default: settings.posY, schema: z.number().nullable() },
        region: { default: settings.region, schema: z.string().nullable() },
        showItems: { default: settings.showItems, schema: z.boolean() },
        itemPlan: { default: settings.itemPlan, schema: z.any().nullable() }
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
    w.setIgnoreMouseEvents(!this.state.arranging)
    try {
      const { WIDTH, HEIGHT } = AkariGameHintWindow
      const wa = screen.getPrimaryDisplay().workArea
      let x = Math.round(wa.x + wa.width - WIDTH - 24)
      // 1.6.77：默认贴右边缘、在右上角计分/时间下面，不压小地图、不挡画面中间
      let y = Math.round(wa.y + Math.max(70, wa.height * 0.08))
      // 1.6.75：用拖动后保存的位置（屏幕变了、跑到屏幕外就回默认位置）
      const { posX, posY } = this.settings
      if (posX !== null && posY !== null) {
        const d = screen.getDisplayMatching({ x: posX, y: posY, width: WIDTH, height: HEIGHT })
        const a = d.workArea
        if (
          posX >= a.x - WIDTH / 2 &&
          posY >= a.y &&
          posX <= a.x + a.width - WIDTH / 2 &&
          posY <= a.y + a.height - 40
        ) {
          x = posX
          y = posY
        }
      }
      w.setBounds({ x, y, width: WIDTH, height: HEIGHT })
    } catch {
      // 拿不到屏幕信息就用默认位置
    }
  }

  /**
   * 1.6.80：只在游戏进程在跑（gameflow = InProgress）且提示功能开着（总开关 + 任意一项内容）时轮询，
   * 对局结束立即停，下一局再开（规则见 shared/haru/game-hint-poll.ts）
   */
  private _shouldPoll = computed(() =>
    shouldPollGameHint(this.settings, this._leagueClient.data?.gameflow?.session?.phase)
  )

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
      // 1.6.75：倒计时以发请求和收到回复的中点为准（接口返回的是那一刻的剩余秒数），
      // 卡片按时间戳本地每 100ms 刷新，不再等 1 秒一次的轮询，和游戏里差不到 0.1 秒
      const t0 = Date.now()
      const { data } = await this._gameClient.api.getAllGameData()
      const t1 = Date.now()
      const hint = buildGameHint(data)
      if (this.state.preview) {
        // 预览期间不覆盖
      } else if (hint?.dead) {
        // 同一次阵亡里只在偏差超过 150ms 时才更新时间戳，避免数字来回跳
        hint.respawnAt = respawnTimePoint({
          sentAt: t0,
          receivedAt: t1,
          respawnMs: hint.respawnMs,
          respawnIn: hint.respawnIn,
          prev: this.state.hint?.respawnAt
        })
        this.state.setHint(hint)
        // 快复活时按剩余时间排下一次，复活后卡片立刻收起
        next = deadPollDelay(hint.respawnAt, Date.now())
      } else if (
        hint &&
        this.settings.showItems &&
        this.settings.itemPlan &&
        (hint.gameTime ?? 0) > 0 &&
        (hint.gameTime ?? 0) < OPENING_PLAN_SECONDS
      ) {
        // 1.6.76：开局在泉水买装备的这段时间显示出装（不是阵亡卡）
        this.state.setHint({ ...hint, respawnAt: undefined })
      } else {
        this.state.setHint(null)
      }
    } catch {
      // 读取界面还没起来（读条中）或游戏已关：静默，继续等
      if (!this.state.preview) this.state.setHint(null)
    }
    if (this._polling && this._shouldPoll.get()) this._schedulePoll(next)
    else if (this._polling) this._stopPoll()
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

    // 对局中且提示功能开着才轮询；对局结束（离开 InProgress）立即停
    this._mobxUtils.reaction(
      () => this._shouldPoll.get(),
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

    // 1.6.76：进入新一局选人时清掉上一局的出装，等这局选完英雄重新导入
    this._mobxUtils.reaction(
      () => this._leagueClient.data?.gameflow?.session?.phase,
      (ph) => {
        if (ph === 'ChampSelect' && this.settings.itemPlan) {
          void this._settingService.set('itemPlan', null)
        }
      }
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

  /** 1.6.75：调整位置。打开后显示示例卡片、可以拖；完成后保存并恢复穿透 */
  private _setArranging(on: boolean) {
    if (this._previewTimer) clearTimeout(this._previewTimer)
    this._previewTimer = null
    if (on) {
      this.createWindow()
      this.state.setArranging(true)
      this.state.setHint(GAME_HINT_PREVIEW, true)
      this._applyOverlay()
    } else {
      const w = this._window
      if (w && !w.isDestroyed()) {
        const b = w.getBounds()
        void this._settingService.set('posX', b.x)
        void this._settingService.set('posY', b.y)
        w.setIgnoreMouseEvents(true)
      }
      this.state.setArranging(false)
      this.state.setHint(null)
    }
  }

  private _registerIpc() {
    this._ipc.onCall(this._namespace, 'arrange', (_, on: boolean) => this._setArranging(!!on))
    this._ipc.onCall(this._namespace, 'moveBy', (_, dx: number, dy: number) => {
      const w = this._window
      if (!this.state.arranging || !w || w.isDestroyed()) return
      const [x, y] = w.getPosition()
      w.setPosition(Math.round(x + dx), Math.round(y + dy))
    })

    this._ipc.onCall(this._namespace, 'preview', () => {
      if (this.state.arranging) return
      if (this._previewTimer) clearTimeout(this._previewTimer)
      this.createWindow()
      this.state.setHint({ ...GAME_HINT_PREVIEW }, true)
      this._previewTimer = setTimeout(() => {
        this._previewTimer = null
        this.state.setHint(null)
      }, AkariGameHintWindow.PREVIEW_MS)
    })
  }

  /**
   * 1.6.77：基类已经注册了 resetPosition 的 IPC（会调用这个方法），
   * 1.6.75/1.6.76 又注册一次导致启动报「already exists」，改成覆盖方法
   */
  override resetPosition() {
    void this._settingService.set('posX', null)
    void this._settingService.set('posY', null)
    this.settings.posX = null
    this.settings.posY = null
    this._applyOverlay()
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
    return ['hint', 'preview', 'arranging'] as const
  }

  protected override getSettingPropKeys() {
    return [
      'enabled',
      'showThreat',
      'showAntiHeal',
      'showEvent',
      'region',
      'showItems',
      'itemPlan'
    ] as const
  }
}
