/**
 * 我的阵容：排序与「不再自动导入」（已删除 / 已清空的阵容码和文章）的纯逻辑，可单测。
 */

export interface SortableLineup {
  id: string
  name: string
  code: string
  createdAt: number
  pinned?: boolean
  order?: number
  author?: string
  source?: string
  articleKey?: string
  tier?: string
  publishedAt?: number
}

export const MY_LINEUP_SORTS = [
  { key: 'manual', label: '手动排序（拖动）' },
  { key: 'created-desc', label: '导入时间 新→旧' },
  { key: 'created-asc', label: '导入时间 旧→新' },
  { key: 'published', label: '文章日期 新→旧' },
  { key: 'name', label: '名称' },
  { key: 'source', label: '来源' },
  { key: 'tier', label: '评级' }
] as const
export type MyLineupSort = (typeof MY_LINEUP_SORTS)[number]['key']

export function normalizeSort(v: unknown): MyLineupSort {
  return MY_LINEUP_SORTS.some((s) => s.key === v) ? (v as MyLineupSort) : 'manual'
}

/** 「S级」「A+」「T0」「SS」→ 排名，越小越强；没有评级排最后 */
export function tierRank(tier?: string) {
  const t = (tier ?? '').toUpperCase().replace(/\s|级|档/g, '')
  const m = /^(T[0-3]|S{1,3}|[ABCD])([+-]?)/.exec(t)
  if (!m) return 99
  const base = m[1].startsWith('T')
    ? Number(m[1][1]) * 3 + 3 // T0 = S 级
    : ({ SSS: 0, SS: 1, S: 3, A: 6, B: 9, C: 12, D: 15 } as Record<string, number>)[m[1]]
  return base + (m[2] === '+' ? -1 : m[2] === '-' ? 1 : 0)
}

const legacyOrder = (x: SortableLineup) => x.order ?? x.createdAt
const zh = (a: string, b: string) => a.localeCompare(b, 'zh-Hans-CN')

/**
 * 置顶的永远在前；同组内按选中的方式排。
 * manual：按 manualOrder（拖动后保存的 id 顺序），没在里面的（新加的）排在最前，再按旧的 order / 添加时间。
 */
export function sortMyLineupsBy<T extends SortableLineup>(
  all: T[],
  sort: MyLineupSort,
  manualOrder: string[] = []
): T[] {
  const pos = new Map(manualOrder.map((id, i) => [id, i]))
  const cmp = (a: T, b: T): number => {
    switch (sort) {
      case 'created-desc':
        return b.createdAt - a.createdAt
      case 'created-asc':
        return a.createdAt - b.createdAt
      case 'published':
        return (b.publishedAt ?? b.createdAt) - (a.publishedAt ?? a.createdAt)
      case 'name':
        return zh(a.name, b.name)
      case 'source':
      {
        // 没有来源（手动添加）的排最后
        const sa = a.author || a.source || ''
        const sb = b.author || b.source || ''
        if (!sa !== !sb) return sa ? -1 : 1
        return zh(sa, sb) || b.createdAt - a.createdAt
      }
      case 'tier':
        return tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt
      default: {
        const pa = pos.get(a.id)
        const pb = pos.get(b.id)
        if (pa !== undefined && pb !== undefined) return pa - pb
        if (pa !== undefined) return 1
        if (pb !== undefined) return -1
        return legacyOrder(a) - legacyOrder(b)
      }
    }
  }
  return [...all].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || cmp(a, b))
}

/** 拖动：把 fromId 放到 toId 的位置（before=true 放在它前面，否则后面），返回新的 id 顺序 */
export function moveInOrder(ids: string[], fromId: string, toId: string, before = true): string[] {
  if (fromId === toId) return [...ids]
  const rest = ids.filter((id) => id !== fromId)
  if (rest.length === ids.length) return [...ids]
  const i = rest.indexOf(toId)
  if (i === -1) return [...ids]
  rest.splice(before ? i : i + 1, 0, fromId)
  return rest
}

// ---- 不再自动导入 ----

export interface DismissedState {
  codes: string[]
  articleKeys: string[]
}

export const emptyDismissed = (): DismissedState => ({ codes: [], articleKeys: [] })

export function parseDismissed(raw: string | null | undefined): DismissedState {
  try {
    const v = JSON.parse(raw || '')
    return {
      codes: Array.isArray(v?.codes) ? v.codes.map(String) : [],
      articleKeys: Array.isArray(v?.articleKeys) ? v.articleKeys.map(String) : []
    }
  } catch {
    return emptyDismissed()
  }
}

const MAX_DISMISSED = 2000

/** 删除 / 清空的阵容记下阵容码和来源文章，合集自动更新时跳过 */
export function addDismissed(
  state: DismissedState,
  items: { code?: string; articleKey?: string }[]
): DismissedState {
  const codes = new Set(state.codes)
  const keys = new Set(state.articleKeys)
  for (const x of items) {
    if (x.code?.trim()) codes.add(x.code.trim())
    if (x.articleKey) keys.add(x.articleKey)
  }
  return {
    codes: [...codes].slice(-MAX_DISMISSED),
    articleKeys: [...keys].slice(-MAX_DISMISSED)
  }
}

/** 用户手动再加（粘贴阵容码 / 点「获取」）时撤销 */
export function removeDismissed(
  state: DismissedState,
  x: { code?: string; articleKey?: string }
): DismissedState {
  return {
    codes: state.codes.filter((c) => c !== x.code?.trim()),
    articleKeys: state.articleKeys.filter((k) => k !== x.articleKey)
  }
}

export function isDismissed(state: DismissedState, x: { code?: string; articleKey?: string }) {
  return (
    (!!x.code?.trim() && state.codes.includes(x.code.trim())) ||
    (!!x.articleKey && state.articleKeys.includes(x.articleKey))
  )
}

/** 勾选：全选 / 取消（全选范围是当前显示的列表） */
export function toggleAll(selected: Set<string>, visibleIds: string[]): Set<string> {
  const allOn = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id))
  return allOn ? new Set() : new Set(visibleIds)
}
