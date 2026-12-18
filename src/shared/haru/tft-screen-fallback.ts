/**
 * 云顶自动接受的「画面点击兜底」触发逻辑（纯逻辑，假计时器可测）
 *
 * 真机（1.6.36）：AFK_CHECK 后 POST indicateAfkReadiness 返回 200 afkReady:true，
 * 但云顶客户端画面上的「接受」框不消失，用户以为没接上又手动点。1.6.37 加兜底：
 *   - AFK_CHECK 后接受 POST 失败 / 取不到会话 → 立刻开始看画面
 *   - 否则 2 秒后看画面，「接受」按钮还在 → 点
 *   - 连续两次看到、位置稳定才点（参考 TFT-Auto-Accept 的「点前再确认」）；每个 AFK_CHECK 最多点 2 次
 *   - 停止：TFT.log 出现 CHAMPION_SELECT / Joining game server / 新的 MATCHMAKING / LogExit，
 *     或者距 AFK_CHECK 超过 9.5 秒（确认框 10 秒），或者窗口找不到 / 最小化
 */
import type { TftLogEvent } from './tft-client'

export const FALLBACK_CHECK_AFTER_MS = 2000
export const FALLBACK_WINDOW_MS = 9500
export const FALLBACK_MAX_CLICKS = 2
export const FALLBACK_PROBE_GAP_MS = 350
export const FALLBACK_AFTER_CLICK_MS = 1200
export const FALLBACK_MAX_PROBES = 10

export type FallbackProbe =
  | {
      kind: 'found'
      /** 屏幕坐标（物理像素） */
      x: number
      y: number
      score: number
      /** 窗口宽（像素），用来判断两次位置是否一致 */
      winW: number
      detail: string
    }
  /** untrusted（1.6.41）：找到的窗口没通过云顶客户端核对（签名 / 窗口类 / 尺寸 / 多个候选），不截不点 */
  | { kind: 'none' | 'nowindow' | 'minimized' | 'error' | 'untrusted'; detail: string }

export interface TftScreenFallbackDeps {
  /** 自动接受 + 画面点击兜底都开着，且是 Windows */
  isEnabled(): boolean
  probe(): Promise<FallbackProbe>
  click(x: number, y: number): Promise<{ ok: boolean; detail: string }>
  /** 开始排队时截一张基准画面（没有确认框的样子） */
  captureBaseline?(): void
  /** 对局开始 / 退出：丢掉内存里的截图（基准画面等） */
  releaseCaptures?(reason: string): void
  log(msg: string): void
  onClicked?(n: number): void
  now?(): number
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(h: unknown): void
}

export class TftScreenFallback {
  private _gen = 0
  private _armedAt = 0
  private _active = false
  private _timer: unknown = null
  private _busy = false
  private _clicks = 0
  private _probes = 0
  private _stable = 0
  private _last: { x: number; y: number } | null = null
  private _started = false

  /** 测试 / 诊断用 */
  clickCount = 0
  lastOutcome: string | null = null

  constructor(private readonly _d: TftScreenFallbackDeps) {}

  private _now() {
    return this._d.now ? this._d.now() : Date.now()
  }

  get active() {
    return this._active
  }

  private _schedule(ms: number) {
    this._clear()
    const gen = this._gen
    const fn = () => {
      this._timer = null
      void this._step(gen)
    }
    this._timer = this._d.setTimer ? this._d.setTimer(fn, ms) : setTimeout(fn, ms)
  }

  private _clear() {
    if (this._timer !== null) {
      ;(this._d.clearTimer ?? ((h) => clearTimeout(h as any)))(this._timer)
      this._timer = null
    }
  }

  onLogEvent(ev: TftLogEvent) {
    if (ev.kind === 'party' && ev.name === 'AFK_CHECK') {
      this.arm()
      return
    }
    if (ev.kind === 'party' && ev.name === 'CHAMPION_SELECT') return this._end('TFT.log: CHAMPION_SELECT')
    if (ev.kind === 'joining') return this._end('TFT.log: Joining game server')
    if (ev.kind === 'exit') return this._end('TFT.log: LogExit')
    if (ev.kind === 'party' && ev.name === 'MATCHMAKING') {
      this.stop('TFT.log: 新的 MATCHMAKING（回到排队）')
      this._baseline()
      return
    }
    if (ev.kind === 'lobby' && ev.state === 'Matchmaking') this._baseline()
  }

  /** 对局已开始 / 客户端退出：停止并丢掉内存里的截图 */
  private _end(reason: string) {
    this.stop(reason)
    try {
      this._d.releaseCaptures?.(reason)
    } catch {
      // ignore
    }
  }

  private _baseline() {
    if (!this._d.captureBaseline || !this._d.isEnabled()) return
    try {
      this._d.captureBaseline()
    } catch {
      // ignore
    }
  }

  arm() {
    if (!this._d.isEnabled()) {
      this._d.log('screen fallback: AFK_CHECK seen, 画面点击兜底关闭（或非 Windows）')
      return
    }
    if (this._active && this._now() - this._armedAt < FALLBACK_WINDOW_MS) {
      this._d.log('screen fallback: AFK_CHECK duplicate, already watching')
      return
    }
    this._gen++
    this._active = true
    this._armedAt = this._now()
    this._clicks = 0
    this._probes = 0
    this._stable = 0
    this._last = null
    this._started = false
    this.lastOutcome = null
    this._d.log(`screen fallback: armed, first screen check in ${FALLBACK_CHECK_AFTER_MS} ms`)
    this._schedule(FALLBACK_CHECK_AFTER_MS)
  }

  /** 接受 POST 的最终结果 */
  onAcceptResult(r: { ok: boolean; noSession?: boolean; detail?: string }) {
    if (!this._active || r.ok || this._started) return
    this._d.log(`screen fallback: accept POST ${r.noSession ? 'had no session' : 'failed'} -> checking screen now`)
    this._schedule(0)
  }

  stop(reason: string) {
    if (!this._active) return
    this._gen++
    this._active = false
    this._clear()
    this.lastOutcome = `stopped: ${reason}`
    this._d.log(`screen fallback: stop (${reason}); clicks=${this._clicks}`)
  }

  private async _step(gen: number) {
    if (gen !== this._gen || !this._active || this._busy) return
    this._started = true
    const elapsed = this._now() - this._armedAt
    if (elapsed >= FALLBACK_WINDOW_MS) return this.stop('确认框 10 秒已过')
    if (!this._d.isEnabled()) return this.stop('设置已关闭')
    if (this._probes >= FALLBACK_MAX_PROBES) return this.stop(`已看 ${this._probes} 次画面`)
    this._probes++
    this._busy = true
    let p: FallbackProbe
    try {
      p = await this._d.probe()
    } catch (e: any) {
      p = { kind: 'error', detail: String(e?.message ?? e) }
    } finally {
      this._busy = false
    }
    if (gen !== this._gen || !this._active) return
    this._d.log(`screen fallback: probe #${this._probes} @${elapsed} ms -> ${p.kind}: ${p.detail}`)
    if (p.kind === 'nowindow') return this.stop('没找到云顶窗口')
    if (p.kind === 'minimized') return this.stop('云顶窗口最小化，跳过')
    if (p.kind === 'untrusted') return this.stop('窗口没通过云顶客户端核对，不截图、不点击')
    if (p.kind === 'error') {
      this._stable = 0
      return this._schedule(FALLBACK_PROBE_GAP_MS)
    }
    if (p.kind === 'none') {
      this._stable = 0
      this._last = null
      if (this._clicks > 0) return this.stop('点击后按钮已消失')
      return this._schedule(FALLBACK_PROBE_GAP_MS)
    }
    if (p.kind !== 'found') return
    const tol = Math.max(8, p.winW * 0.02)
    if (this._last && Math.hypot(p.x - this._last.x, p.y - this._last.y) <= tol) this._stable++
    else this._stable = 1
    this._last = { x: p.x, y: p.y }
    if (this._stable < 2) return this._schedule(FALLBACK_PROBE_GAP_MS)
    if (this._now() - this._armedAt >= FALLBACK_WINDOW_MS) return this.stop('确认框 10 秒已过')
    this._clicks++
    this._stable = 0
    this._last = null
    this._busy = true
    let r: { ok: boolean; detail: string }
    try {
      r = await this._d.click(p.x, p.y)
    } catch (e: any) {
      r = { ok: false, detail: String(e?.message ?? e) }
    } finally {
      this._busy = false
    }
    if (r.ok) {
      this.clickCount++
      this._d.onClicked?.(this._clicks)
    }
    this.lastOutcome = `click ${this._clicks}: ${r.ok ? 'ok' : 'fail'} ${r.detail}`
    this._d.log(`screen fallback: click ${this._clicks}/${FALLBACK_MAX_CLICKS} at (${p.x},${p.y}) score ${p.score} -> ${r.ok ? 'sent' : 'NOT sent'}: ${r.detail}`)
    if (gen !== this._gen || !this._active) return
    if (this._clicks >= FALLBACK_MAX_CLICKS) return this.stop(`已点 ${this._clicks} 次`)
    this._schedule(FALLBACK_AFTER_CLICK_MS)
  }
}
