import type { UxCommandLine } from '@shared/shards/league-client-ux'

/**
 * LeagueClient 连接循环所需的宿主能力。抽出来是为了能在测试里替换掉真实的 WebSocket / 进程查询。
 */
export interface LcConnectingLoopHost {
  /** 当前连接目标（state.connectingClient） */
  getTarget(): UxCommandLine | null
  setTarget(c: UxCommandLine | null): void
  /** 目标是否仍在已启动的客户端列表中 */
  isLaunched(pid: number): boolean
  /** 一次连接尝试；失败抛错 */
  connect(cmd: UxCommandLine): Promise<void>
  isConnected(): boolean
  disconnect(): void
  /** 删除缓存的 lastConnectedClient */
  forgetLastConnected(): Promise<void>
  onError(error: unknown): void
  sleep(ms: number): Promise<void>
  retryInterval: number
}

/**
 * 连接 LeagueClient 的重试循环。
 *
 * 移植自 LeagueAkari 699df2a（fix(league-client): reset connecting state on failure ...，MIT）：
 * - 非 ECONNREFUSED 的错误（如 403、超时）之前直接 break，却没有清空 connectingClient，
 *   界面一直停在「连接中」，之后启动新客户端也不会再自动连接；
 * - 恢复上次连接（lastConnectedClient）失败时删掉这份过期缓存；
 * - 同一时刻只跑一个循环；循环途中目标被换掉时，改连新目标而不是把新目标清空。
 */
export class LcConnectingLoop {
  /** 仅尝试一次（手动 force 连接 / 只关了 UX 的恢复连接） */
  oneAttempt = false
  /** 当前目标来自 lastConnectedClient 缓存 */
  resuming = false

  private _running = false

  constructor(private readonly _host: LcConnectingLoopHost) {}

  get running() {
    return this._running
  }

  resetFlags() {
    this.oneAttempt = false
    this.resuming = false
  }

  async run() {
    if (this._running) {
      return
    }

    this._running = true
    const h = this._host

    try {
      while (true) {
        const target = h.getTarget()

        // 连接途中，目标丢失，停止连接
        if (!target) {
          break
        }

        const isOneAttempt = this.oneAttempt
        const isResumeAttempt = this.resuming

        // 目标连接对象已不在当前启动列表中，停止连接
        if (!isOneAttempt && !h.isLaunched(target.pid)) {
          h.setTarget(null)
          break
        }

        try {
          await h.connect(target)

          if (h.getTarget() === target) {
            this.resetFlags()
            h.setTarget(null) // finished connecting!
            break
          }

          // 连接期间目标已换成别的客户端：断开这次的，去连新的
          if (h.isConnected()) {
            h.disconnect()
          }

          continue
        } catch (error) {
          if ((error as any)?.code !== 'ECONNREFUSED') {
            h.onError(error)

            if (isResumeAttempt) {
              await h.forgetLastConnected().catch(() => {})
            }

            if (h.getTarget() === target) {
              this.resetFlags()
              h.setTarget(null)
              break
            }

            continue
          }
        }

        if (isOneAttempt) {
          if (isResumeAttempt) {
            await h.forgetLastConnected().catch(() => {})
          }

          if (h.getTarget() === target) {
            this.resetFlags()
            h.setTarget(null)
            break
          }

          continue
        }

        await h.sleep(h.retryInterval)
      }
    } finally {
      this._running = false
    }
  }
}
