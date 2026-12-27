/**
 * 相同阵容码的阵容折叠成一张卡片（只影响显示，不删除任何数据）。
 *
 * 判定「相同」：
 * - 阵容码去掉首尾空白、转小写后相同；或
 * - 解析出的英雄集合相同（阵容码格式不同但英雄一样，比如腾讯阵容库没有阵容码，只有英雄列表）。
 * 两条规则任一命中就归为一组（传递闭包：A 码同 B、B 英雄同 C → 三个一组）。
 *
 * 组里显示「最好」的一个：评级最高 → 最新 → 原列表里靠前。
 * 组在结果里的位置 = 组内成员在原列表里最靠前的位置（保持原排序）。
 */

export interface LineupGroupKeys {
  /** 阵容码（可空） */
  code?: string | null
  /** 英雄 ID 列表（可空；重复会被去掉，顺序无关） */
  heroIds?: readonly string[] | null
}

export interface LineupGroupOptions<T> {
  keys: (item: T) => LineupGroupKeys
  /** 越大越好；默认 0 */
  rating?: (item: T) => number
  /** 时间戳（ms），越大越新；默认 0 */
  time?: (item: T) => number
}

export interface LineupGroup<T> {
  /** 显示的那一个 */
  best: T
  /** 同阵容码的其它（按「好」排序），不含 best */
  others: T[]
  /** 组的稳定 key（best 不变时不变） */
  key: string
}

export function normalizeTeamCode(code: string | null | undefined): string {
  return (code ?? '').trim().toLowerCase()
}

/** 英雄集合 key：去重、排序；不足 2 个英雄时不参与匹配（避免空阵容全并到一起） */
export function heroSetKey(heroIds: readonly string[] | null | undefined): string {
  const set = [...new Set((heroIds ?? []).map((h) => String(h).trim()).filter(Boolean))]
  if (set.length < 2) return ''
  return set.sort().join(',')
}

export function groupLineupsByCode<T>(items: readonly T[], opts: LineupGroupOptions<T>): LineupGroup<T>[] {
  const n = items.length
  const parent = Array.from({ length: n }, (_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb)
  }

  const firstByKey = new Map<string, number>()
  items.forEach((item, i) => {
    const k = opts.keys(item)
    const code = normalizeTeamCode(k.code)
    const heroes = heroSetKey(k.heroIds)
    for (const key of [code ? `c:${code}` : '', heroes ? `h:${heroes}` : '']) {
      if (!key) continue
      const j = firstByKey.get(key)
      if (j === undefined) firstByKey.set(key, i)
      else union(i, j)
    }
  })

  const rating = opts.rating ?? (() => 0)
  const time = opts.time ?? (() => 0)
  const better = (a: number, b: number) =>
    rating(items[b]) - rating(items[a]) || time(items[b]) - time(items[a]) || a - b

  const members = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const r = find(i)
    const list = members.get(r)
    if (list) list.push(i)
    else members.set(r, [i])
  }

  // root 是组内最小下标，按 root 排序即保持原顺序
  return [...members.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, idx]) => {
      const sorted = [...idx].sort(better)
      return {
        best: items[sorted[0]],
        others: sorted.slice(1).map((i) => items[i]),
        key: String(sorted[0])
      }
    })
}
