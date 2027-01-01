import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TFT_CLIENT_NAMESPACE, type TftClientStatus } from '@shared/haru/tft-client'
import { getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'

/**
 * 1.6.39：云顶独立客户端状态，全窗口共用一份。
 * 1.6.97：主进程状态有变化时推 'status' 事件；这里只留 10 秒一次的兜底轮询，窗口隐藏时停掉；
 * 内容没变就不写 ref（下游 computed 不重算）。诊断大字段（accept trace 等）改走 getDiagnostics。
 */
const status = shallowRef<TftClientStatus | null>(null)
/** 至少问过一次主进程（成功或失败都算），用来避免启动瞬间误判「没开」 */
const known = ref(false)
let users = 0
let timer: ReturnType<typeof setInterval> | null = null
let ipcRef: AkariIpcRenderer | null = null
let offEvent: (() => void) | null = null
let lastKey = ''

const FALLBACK_POLL_MS = 10_000

function apply(next: TftClientStatus | null) {
  const key = next ? JSON.stringify(next) : ''
  known.value = true
  if (key === lastKey) return
  lastKey = key
  status.value = next
}

async function refresh() {
  if (!ipcRef) return
  try {
    apply(await ipcRef.call<TftClientStatus>(TFT_CLIENT_NAMESPACE, 'getStatus'))
  } catch {
    apply(null)
  }
}

const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'

function startTimer() {
  if (timer || hidden()) return
  timer = setInterval(() => void refresh(), FALLBACK_POLL_MS)
}
function stopTimer() {
  if (timer) clearInterval(timer)
  timer = null
}
function onVisibility() {
  if (hidden()) stopTimer()
  else {
    void refresh()
    startTimer()
  }
}

function start() {
  offEvent = ipcRef!.onEvent(TFT_CLIENT_NAMESPACE, 'status', (st: TftClientStatus) => apply(st))
  void refresh()
  startTimer()
  document.addEventListener('visibilitychange', onVisibility)
}
function stop() {
  stopTimer()
  offEvent?.()
  offEvent = null
  document.removeEventListener('visibilitychange', onVisibility)
}

export function useTftClientStatus() {
  ipcRef ??= useInstance(AkariIpcRenderer)
  if (users++ === 0) start()
  if (getCurrentScope()) {
    onScopeDispose(() => {
      users--
      if (users <= 0) {
        users = 0
        stop()
      }
    })
  }
  return { status, known, refresh }
}

/** 1.6.97：诊断用的大字段（接受记录、最近事件路径），只在诊断 / 状态弹窗打开时取 */
export async function fetchTftDiagnostics(ipc: AkariIpcRenderer) {
  try {
    return await ipc.call<{ acceptTrace: string[]; recentEventUris: string[] }>(
      TFT_CLIENT_NAMESPACE,
      'getDiagnostics'
    )
  } catch {
    return null
  }
}
