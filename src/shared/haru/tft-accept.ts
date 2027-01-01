/**
 * 云顶独立客户端自动接受（纯逻辑，便于回放测试）
 *
 * 1.6.21 / 1.6.22 真机验证可用的做法，原样保留为核心：
 *   TFT.log 出现 `Event[AFK_CHECK] received` → 等用户设的延迟（最多 6 秒）
 *   → 现取 LCU 的 league_edge 地址 + league-session-token
 *   → POST {edge}/team-builder-ledge/v3/indicateAfkReadiness（Bearer token）
 *
 * 1.6.31 / 1.6.32 加的东西里会让接受失效的都去掉了：
 *   - 不再因为大厅状态（Frontend / SoloMode / SocialMode）或猜的事件名取消接受
 *     （客户端在确认框前后会切回 Frontend，那是正常的）
 *   - 不再先用几分钟前缓存的令牌（令牌是 10 分钟有效的 JWT），开火时现取，取不到才用备用
 *   - 不再有 8 秒冷却：只在「已经排着 / 正在发」时忽略重复的 AFK_CHECK
 *   - 不再和 Riot Client 本机接口那条路径共用计时器 / 冷却
 *   - 不看 LCU 的 ready-check（云顶独立客户端根本没有）
 * 只有两种明确证据会取消：客户端退出（LogExit）、已经在连游戏服务器（Joining game server）。
 *
 * 1.6.37：云顶不再等「接受延时」（那个设置只给英雄联盟客户端用）。真机诊断里用户设了 1 秒，
 * 每次都白等 1 秒；云顶确认框只有 10 秒，看到 AFK_CHECK 就立刻发。重复行去重、重试都保留。
 * 每次 POST 的最终结果通过 onResult 告诉调用方（主进程拿来弹「已自动接受」提示；1.6.60：画面点击兜底已移除）。
 */
import { shouldCancelTftAccept } from './accept-guard'
import { TFT_AFK_READY_BODY, type TftLogEvent } from './tft-client'

export const TFT_ACCEPT_PATH = '/team-builder-ledge/v3/indicateAfkReadiness'
/** 云顶接受的等待时间：立即 */
export const TFT_ACCEPT_DELAY_MS = 0
export const TFT_ACCEPT_ATTEMPTS = 3
/** 刚接受成功后这么久内再来的 AFK_CHECK 当作同一个确认框的重复行 */
export const TFT_DUP_WINDOW_MS = 2500
/** 备用会话（开始匹配时取的）最多用多久：令牌 10 分钟有效 */
export const TFT_FALLBACK_SESSION_MAX_AGE = 8 * 60_000

export interface TftSession {
  edge: string
  token: string
}

export interface TftHttpResult {
  status: number
  data: unknown
}

export interface TftAcceptDeps {
  isEnabled(): boolean
  /** 1.6.37 起不再使用（云顶立即接受），保留字段兼容旧调用 */
  delaySeconds?(): number
  /** 每个 AFK_CHECK 的接受最终结果：ok = 2xx；noSession = 取不到会话 */
  onResult?(r: { ok: boolean; noSession: boolean; detail: string }): void
  /** 现从 LCU 取会话；取不到就抛错 */
  fetchSession(): Promise<TftSession>
  /** 发请求；网络错误时抛错，HTTP 状态码不抛 */
  post(url: string, body: unknown, headers: Record<string, string>): Promise<TftHttpResult>
  log(msg: string): void
  now?(): number
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(h: unknown): void
  sleep?(ms: number): Promise<void>
}

export function normalizeSession(edge: unknown, token: unknown): TftSession | null {
  if (typeof edge !== 'string' || !/^https:\/\//.test(edge.trim())) return null
  if (typeof token !== 'string' || !token.trim()) return null
  // token 有时带引号（JSON 字符串）
  return { edge: edge.trim().replace(/\/+$/, ''), token: token.trim().replace(/^"|"$/g, '') }
}

function shortBody(data: unknown) {
  if (data == null || data === '') return ''
  try {
    const s = typeof data === 'string' ? data : JSON.stringify(data)
    return s.length > 300 ? `${s.slice(0, 300)}…` : s
  } catch {
    return String(data)
  }
}

function hostOf(url: string) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export class TftAcceptController {
  private _timer: unknown = null
  private _inFlight = false
  private _gen = 0
  private _lastOkAt = 0
  private _fallback: (TftSession & { at: number }) | null = null
  private _prefetching: Promise<void> | null = null

  lastReadyCheckAt: number | null = null
  lastAcceptAt: number | null = null
  lastAcceptResult: string | null = null
  /** 实际发出的 POST 次数（测试 / 诊断用） */
  postCount = 0

  constructor(private readonly _d: TftAcceptDeps) {}

  private _now() {
    return this._d.now ? this._d.now() : Date.now()
  }
  private _sleep(ms: number) {
    return this._d.sleep ? this._d.sleep(ms) : new Promise<void>((r) => setTimeout(r, ms))
  }

  get pending() {
    return this._timer !== null || this._inFlight
  }

  get fallbackSessionAt() {
    return this._fallback?.at ?? null
  }

  get fallbackSessionFresh() {
    return !!this._fallback && this._now() - this._fallback.at < TFT_FALLBACK_SESSION_MAX_AGE
  }

  /** 开始匹配时预取一份备用会话（开火时现取失败才用） */
  prefetch(): Promise<void> {
    if (this._prefetching) return this._prefetching
    this._prefetching = (async () => {
      try {
        const s = await this._d.fetchSession()
        this._fallback = { ...s, at: this._now() }
      } catch (e: any) {
        this._d.log(`TFT accept: prefetch session failed: ${e?.message ?? e}`)
      } finally {
        this._prefetching = null
      }
    })()
    return this._prefetching
  }

  /** 日志里认出的事件（只传非初次读取的） */
  onEvent(ev: TftLogEvent) {
    if (ev.kind === 'party' && ev.name === 'AFK_CHECK') {
      this.onAfkCheck()
      return
    }
    if (ev.kind === 'lobby' && ev.state === 'Matchmaking') {
      void this.prefetch()
      return
    }
    if (shouldCancelTftAccept(ev)) {
      this.cancel(
        ev.kind === 'exit' ? 'TFT client exited (LogExit)' : 'already joining game server'
      )
    }
  }

  cancel(reason: string) {
    if (this._timer === null && !this._inFlight) return
    this._gen++
    if (this._timer !== null) {
      ;(this._d.clearTimer ?? ((h) => clearTimeout(h as any)))(this._timer)
      this._timer = null
    }
    this._d.log(`TFT accept: cancelled (${reason})`)
  }

  onAfkCheck() {
    const now = this._now()
    this.lastReadyCheckAt = now
    if (!this._d.isEnabled()) {
      this._d.log('TFT accept: AFK_CHECK seen but auto-accept is OFF')
      return
    }
    if (this._timer !== null || this._inFlight) {
      this._d.log('TFT accept: AFK_CHECK duplicate (already scheduled / in flight)')
      return
    }
    if (this._lastOkAt && now - this._lastOkAt < TFT_DUP_WINDOW_MS) {
      this._d.log('TFT accept: AFK_CHECK duplicate (accepted just now)')
      return
    }
    const delay = TFT_ACCEPT_DELAY_MS
    const gen = ++this._gen
    this._d.log('TFT accept: AFK_CHECK -> accepting now')
    const fire = () => {
      this._timer = null
      void this._fire(gen)
    }
    this._timer = this._d.setTimer ? this._d.setTimer(fire, delay) : setTimeout(fire, delay)
  }

  private async _getSession(forceFresh: boolean): Promise<TftSession | null> {
    try {
      const s = await this._d.fetchSession()
      this._fallback = { ...s, at: this._now() }
      return s
    } catch (e: any) {
      this._d.log(`TFT accept: fetch session from LCU failed: ${e?.message ?? e}`)
    }
    if (!forceFresh && this._fallback && this.fallbackSessionFresh) {
      this._d.log('TFT accept: using prefetched session')
      return this._fallback
    }
    return null
  }

  /**
   * 1.6.97：用户在指挥台点核心接受（手动，不看自动接受开关）。
   * 已经在排 / 在发时不重复发；返回是否发起了。
   */
  acceptNow(): boolean {
    if (this._timer !== null || this._inFlight) return false
    const gen = ++this._gen
    this._d.log('TFT accept: manual accept from hub core')
    void this._fire(gen, true)
    return true
  }

  private async _fire(gen: number, manual = false) {
    if (gen !== this._gen) return
    if (!manual && !this._d.isEnabled()) {
      this._d.log('TFT accept: auto-accept turned OFF while waiting, skip')
      return
    }
    this._inFlight = true
    this.lastAcceptAt = this._now()
    let badToken = false
    let ok = false
    let noSession = false
    try {
      for (let attempt = 1; attempt <= TFT_ACCEPT_ATTEMPTS; attempt++) {
        if (gen !== this._gen) return
        const sess = await this._getSession(badToken)
        if (gen !== this._gen) return
        noSession = !sess
        if (!sess) {
          this.lastAcceptResult =
            'fail 英雄联盟客户端未连接或读不到会话令牌（接受云顶对局要用它的会话）'
          this._d.log(`TFT accept: attempt ${attempt} no session`)
          if (attempt < TFT_ACCEPT_ATTEMPTS) await this._sleep(400)
          continue
        }
        const url = `${sess.edge}${TFT_ACCEPT_PATH}`
        let res: TftHttpResult
        try {
          this.postCount++
          res = await this._d.post(url, TFT_AFK_READY_BODY, {
            Authorization: `Bearer ${sess.token}`,
            Accept: 'application/json',
            'Content-Type': 'application/json'
          })
        } catch (e: any) {
          this.lastAcceptResult = `fail 网络错误 ${e?.code ?? ''} ${e?.message ?? e}`.trim()
          this._d.log(
            `TFT accept: attempt ${attempt} POST ${hostOf(url)} network error: ${e?.code ?? ''} ${e?.message ?? e}`
          )
          if (attempt < TFT_ACCEPT_ATTEMPTS) await this._sleep(400)
          continue
        }
        const body = shortBody(res.data)
        this._d.log(
          `TFT accept: attempt ${attempt} POST ${hostOf(url)}${TFT_ACCEPT_PATH} -> ${res.status} ${body}`
        )
        if (res.status >= 200 && res.status < 300) {
          this._lastOkAt = this._now()
          this.lastAcceptResult = `ok ${res.status} indicateAfkReadiness`
          ok = true
          return
        }
        this.lastAcceptResult = `fail HTTP ${res.status} ${body}`.trim()
        if (res.status === 401 || res.status === 403) {
          badToken = true
          this._fallback = null
        } else if (res.status < 500 && res.status !== 408 && res.status !== 429) {
          // 其它 4xx：服务器明确拒绝（例如确认框已结束），重试也没用
          return
        }
        if (attempt < TFT_ACCEPT_ATTEMPTS) await this._sleep(400)
      }
    } finally {
      this._inFlight = false
      if (gen === this._gen) {
        try {
          this._d.onResult?.({
            ok,
            noSession: !ok && noSession,
            detail: this.lastAcceptResult ?? ''
          })
        } catch {
          // 调用方的问题不影响接受
        }
      }
    }
  }
}
