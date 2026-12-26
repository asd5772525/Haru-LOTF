/**
 * 1.6.63 播报流：主窗口内的事件记录（顶栏「播报」）。
 * 存 sessionStorage：主窗口被释放后重建（1.6.62）也不丢，退出 Haru 清空。
 */
import {
  type HaruLogEntry,
  type HaruLogTag,
  type HaruLogTone,
  appendLog
} from '@shared/haru/haru-log'
import { useSessionStorage } from '@vueuse/core'
import { computed } from 'vue'

const entries = useSessionStorage<HaruLogEntry[]>('haru-log-v1', [])
/** 最后一次打开播报面板时看到的时间（之后的算未读） */
const seenAt = useSessionStorage<number>('haru-log-seen-v1', 0)

export function pushLog(tag: HaruLogTag, text: string, tone: HaruLogTone = 'info') {
  entries.value = appendLog(entries.value, { t: Date.now(), tag, text, tone })
}

export function useHaruLog() {
  const unread = computed(() => entries.value.filter((e) => e.t > seenAt.value).length)
  const markSeen = () => {
    seenAt.value = Date.now()
  }
  const clear = () => {
    entries.value = []
  }
  return { entries, unread, markSeen, clear }
}
