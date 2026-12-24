import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TFT_CLIENT_NAMESPACE, type TftClientStatus } from '@shared/haru/tft-client'
import { getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'

/**
 * 1.6.39：云顶独立客户端状态，全窗口共用一份轮询（每 3 秒）。
 * 原来只在顶栏里轮询；未连接默认页也要用，合成一处，免得两个定时器各问一遍主进程。
 */
const status = shallowRef<TftClientStatus | null>(null)
/** 至少问过一次主进程（成功或失败都算），用来避免启动瞬间误判「没开」 */
const known = ref(false)
let users = 0
let timer: ReturnType<typeof setInterval> | null = null
let ipcRef: AkariIpcRenderer | null = null

// 1.6.55：3 秒 → 1.5 秒，首页状态跟得上主进程的快查
const POLL_MS = 1500

async function refresh() {
  if (!ipcRef) return
  try {
    status.value = await ipcRef.call<TftClientStatus>(TFT_CLIENT_NAMESPACE, 'getStatus')
  } catch {
    status.value = null
  } finally {
    known.value = true
  }
}

export function useTftClientStatus() {
  ipcRef ??= useInstance(AkariIpcRenderer)
  users++
  if (!timer) {
    void refresh()
    timer = setInterval(() => void refresh(), POLL_MS)
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      users--
      if (users <= 0 && timer) {
        clearInterval(timer)
        timer = null
        users = 0
      }
    })
  }
  return { status, known, refresh }
}
