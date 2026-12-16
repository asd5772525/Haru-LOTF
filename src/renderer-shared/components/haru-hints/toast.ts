/**
 * 右下角轻提示：成功绿 / 提醒金 / 失败红，3 秒自动消失；同 key 合并不刷屏。
 */
import { reactive } from 'vue'

export type ToastKind = 'success' | 'info' | 'error'

export interface HaruToast {
  id: number
  key?: string
  kind: ToastKind
  title: string
  sub?: string
  duration: number
  at: number
  onClick?: () => void
}

export const toastState = reactive<{ list: HaruToast[] }>({ list: [] })

let seq = 0
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export function dismissToast(id: number) {
  const t = timers.get(id)
  if (t) clearTimeout(t)
  timers.delete(id)
  const i = toastState.list.findIndex((x) => x.id === id)
  if (i >= 0) toastState.list.splice(i, 1)
}

export function toast(opts: {
  kind?: ToastKind
  title: string
  sub?: string
  key?: string
  duration?: number
  onClick?: () => void
}) {
  const key = opts.key ?? `${opts.kind ?? 'info'}|${opts.title}`
  const old = toastState.list.find((x) => x.key === key)
  if (old) dismissToast(old.id)
  const item: HaruToast = {
    id: ++seq,
    key,
    kind: opts.kind ?? 'info',
    title: opts.title,
    sub: opts.sub,
    duration: opts.duration ?? 3000,
    at: Date.now(),
    onClick: opts.onClick
  }
  toastState.list.push(item)
  while (toastState.list.length > 4) dismissToast(toastState.list[0].id)
  timers.set(
    item.id,
    setTimeout(() => dismissToast(item.id), item.duration)
  )
  return item.id
}
