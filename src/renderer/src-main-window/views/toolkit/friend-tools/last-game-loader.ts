/**
 * 好友「最后对局日期」的加载器。
 *
 * 思路来自 LeagueAkari 222cdc6 / a130f97（fix(toolkit): pace friend last-game loading and handle
 * rate limits，MIT），按 Haru 的用法改写：
 * - 原来刷新好友列表时对所有好友无间隔地顺序请求战绩，好友多时很快触发 LCU / SGP 限流（429），
 *   之后其他页面（战绩、对局中）也会一起被限流；
 * - 现在每两次请求之间间隔 DEFAULT_FRIEND_LAST_GAME_DELAY_MS，遇到 429 立即停止整批；
 * - 可以随时取消（离开页面、再次刷新、点「停止查询」），被取消的请求会带 AbortSignal 中断。
 */

export const DEFAULT_FRIEND_LAST_GAME_DELAY_MS = 350

export type FriendLastGameBatchResult = {
  status: 'completed' | 'aborted' | 'rate-limited'
  completed: number
  total: number
}

export type FriendLastGameSingleResult =
  | { status: 'loaded'; lastGameDate: number | null }
  | { status: 'rate-limited' }
  | { status: 'aborted' }
  | { status: 'failed' }

export interface FriendLastGameLoaderOptions {
  fetchLastGameDate: (puuid: string, signal: AbortSignal) => Promise<number | null>
  delayMs?: number
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
}

export interface FriendLastGameBatchCallbacks {
  isAlreadyLoaded?: (puuid: string) => boolean
  onItemStart?: (puuid: string) => void
  onItemResult?: (puuid: string, lastGameDate: number | null) => void
  onItemEnd?: (puuid: string) => void
  onProgress?: (completed: number, total: number) => void
}

export function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as {
    status?: unknown
    code?: unknown
    message?: unknown
    response?: { status?: unknown }
  }
  if (e.status === 429 || e.response?.status === 429) return true
  if (e.code === 'ERR_TOO_MANY_REQUESTS') return true
  if (typeof e.message === 'string') {
    return /\b429\b|rate[\s-]*limit|too many requests/i.test(e.message)
  }
  return false
}

export function isAbortLikeError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { name?: unknown; code?: unknown }
  return e.name === 'AbortError' || e.name === 'CanceledError' || e.code === 'ERR_CANCELED'
}

export function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted || ms <= 0) return Promise.resolve()
  return new Promise<void>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function createFriendLastGameLoader(options: FriendLastGameLoaderOptions) {
  const {
    fetchLastGameDate,
    delayMs = DEFAULT_FRIEND_LAST_GAME_DELAY_MS,
    sleep = abortableSleep
  } = options

  let batchController: AbortController | null = null
  const singleControllers = new Map<string, AbortController>()

  const cancelBatch = () => {
    batchController?.abort()
    batchController = null
  }

  const cancelAll = () => {
    cancelBatch()
    for (const c of singleControllers.values()) c.abort()
    singleControllers.clear()
  }

  const loadSingle = async (puuid: string): Promise<FriendLastGameSingleResult> => {
    singleControllers.get(puuid)?.abort()
    const controller = new AbortController()
    singleControllers.set(puuid, controller)

    try {
      const lastGameDate = await fetchLastGameDate(puuid, controller.signal)
      if (controller.signal.aborted) return { status: 'aborted' }
      return { status: 'loaded', lastGameDate }
    } catch (error) {
      if (controller.signal.aborted || isAbortLikeError(error)) return { status: 'aborted' }
      if (isRateLimitError(error)) return { status: 'rate-limited' }
      return { status: 'failed' }
    } finally {
      if (singleControllers.get(puuid) === controller) singleControllers.delete(puuid)
    }
  }

  const loadBatch = async (
    puuids: string[],
    callbacks: FriendLastGameBatchCallbacks = {}
  ): Promise<FriendLastGameBatchResult> => {
    cancelBatch()

    const targets: string[] = []
    const seen = new Set<string>()
    for (const puuid of puuids) {
      if (!puuid || seen.has(puuid) || callbacks.isAlreadyLoaded?.(puuid)) continue
      seen.add(puuid)
      targets.push(puuid)
    }

    const total = targets.length
    if (total === 0) {
      callbacks.onProgress?.(0, 0)
      return { status: 'completed', completed: 0, total: 0 }
    }

    const controller = new AbortController()
    batchController = controller
    let completed = 0
    callbacks.onProgress?.(0, total)

    try {
      for (let i = 0; i < total; i++) {
        if (controller.signal.aborted) return { status: 'aborted', completed, total }

        const puuid = targets[i]
        if (callbacks.isAlreadyLoaded?.(puuid)) {
          completed += 1
          callbacks.onProgress?.(completed, total)
          continue
        }

        callbacks.onItemStart?.(puuid)
        try {
          const lastGameDate = await fetchLastGameDate(puuid, controller.signal)
          if (controller.signal.aborted) return { status: 'aborted', completed, total }
          callbacks.onItemResult?.(puuid, lastGameDate)
        } catch (error) {
          if (controller.signal.aborted || isAbortLikeError(error)) {
            return { status: 'aborted', completed, total }
          }
          if (isRateLimitError(error)) return { status: 'rate-limited', completed, total }
          // 其他错误：跳过这个好友，继续下一个（保持原来的行为）
        } finally {
          callbacks.onItemEnd?.(puuid)
        }

        completed += 1
        callbacks.onProgress?.(completed, total)

        if (i < total - 1 && delayMs > 0) {
          await sleep(delayMs, controller.signal)
          if (controller.signal.aborted) return { status: 'aborted', completed, total }
        }
      }

      return { status: 'completed', completed, total }
    } finally {
      if (batchController === controller) batchController = null
    }
  }

  return { loadSingle, loadBatch, cancelBatch, cancelAll }
}
