/**
 * 1.6.60：热点活动页的纯逻辑——剩余时间文字、快捷筛选、右侧栏「截止时间线」和计数。
 * 只用页面已经拿到的活动列表 + 本机「已领取」标记，不新增数据源。
 */
import type { ActivityItem } from '@shared/haru/news'

export const DAY_MS = 24 * 3600 * 1000
/** 3 天内截止算「即将截止」 */
export const URGENT_MS = 3 * DAY_MS

export type QuickFilter = 'all' | 'free' | 'soon' | 'unclaimed'

export const QUICK_FILTERS: { key: QuickFilter; label: string; tip: string }[] = [
  { key: 'all', label: '全部', tip: '显示所有进行中的活动' },
  { key: 'free', label: '白嫖', tip: '只看免费可领奖励（皮肤、图标、宝箱等）的活动' },
  { key: 'soon', label: '即将截止', tip: '只看 3 天内截止的活动' },
  { key: 'unclaimed', label: '未领取', tip: '隐藏已经标记「已领取」的活动' }
]

export function isQuickFilter(v: unknown): v is QuickFilter {
  return v === 'all' || v === 'free' || v === 'soon' || v === 'unclaimed'
}

type A = Pick<ActivityItem, 'docId' | 'endAt' | 'freebie'>

export const isUrgentAt = (a: Pick<ActivityItem, 'endAt'>, now: number) =>
  !!a.endAt && Date.parse(a.endAt) - now < URGENT_MS

/** 「剩 N 天 / 小时 / 分钟」 */
export function remainLabel(iso: string, now: number) {
  const ms = Date.parse(iso) - now
  if (ms <= 0) return '已结束'
  const days = Math.floor(ms / DAY_MS)
  if (days >= 1) return `剩 ${days} 天`
  const hours = Math.floor(ms / 3600000)
  if (hours >= 1) return `剩 ${hours} 小时`
  return `剩 ${Math.max(1, Math.floor(ms / 60000))} 分钟`
}

export function applyQuickFilter<T extends A>(list: T[], f: QuickFilter, claimed: Set<string>, now: number): T[] {
  switch (f) {
    case 'free':
      return list.filter((a) => !!a.freebie)
    case 'soon':
      return list.filter((a) => isUrgentAt(a, now) && !claimed.has(a.docId))
    case 'unclaimed':
      return list.filter((a) => !claimed.has(a.docId))
    default:
      return list
  }
}

export interface ActivityCounts {
  /** 进行中的活动总数 */
  total: number
  /** 未领取的白嫖活动 */
  free: number
  /** 没标记已领取的 */
  unclaimed: number
  /** 3 天内截止、还没领的 */
  soon: number
  claimed: number
}

export function activityCounts(live: A[], claimed: Set<string>, now: number): ActivityCounts {
  let free = 0
  let unclaimed = 0
  let soon = 0
  let done = 0
  for (const a of live) {
    if (claimed.has(a.docId)) {
      done++
      continue
    }
    unclaimed++
    if (a.freebie) free++
    if (isUrgentAt(a, now)) soon++
  }
  return { total: live.length, free, unclaimed, soon, claimed: done }
}

export interface TimelineRow<T> {
  item: T
  remain: string
  /** 剩余天数（向下取整，不足一天为 0） */
  days: number
  urgent: boolean
}

/** 右侧栏「截止时间线」：有截止时间、没领过的活动，按截止从近到远 */
export function deadlineTimeline<T extends A>(live: T[], claimed: Set<string>, now: number): TimelineRow<T>[] {
  return live
    .filter((a) => a.endAt && Date.parse(a.endAt) > now && !claimed.has(a.docId))
    .sort((a, b) => Date.parse(a.endAt!) - Date.parse(b.endAt!))
    .map((item) => {
      const ms = Date.parse(item.endAt!) - now
      return { item, remain: remainLabel(item.endAt!, now), days: Math.floor(ms / DAY_MS), urgent: ms < URGENT_MS }
    })
}
