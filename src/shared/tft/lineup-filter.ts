/**
 * 云顶阵容页（1.6.36）的筛选、数据状态与两栏判断，纯函数，方便测试。
 */

export type QualityFilter = 'all' | 'S' | 'A'

export interface LineupFilterState {
  keyword: string
  quality: QualityFilter
  heroId: string | null
  author: string | null
  onlyFavorites: boolean
  hideStale: boolean
}

export interface FilterableLineup {
  name: string
  quality: string
  author: string
  heroes: { heroId: string }[]
}

export interface LineupFilterContext<L> {
  isFavorite: (l: L) => boolean
  isStale: (l: L) => boolean
  heroName: (heroId: string) => string | undefined
}

/** 评级是否达到筛选档：S = S 及以上（含 SS），A = A 及以上 */
export function qualityPasses(quality: string, filter: QualityFilter) {
  if (filter === 'all') return true
  if (filter === 'S') return quality.startsWith('S')
  return quality.startsWith('S') || quality === 'A'
}

export function matchesLineupFilter<L extends FilterableLineup>(
  l: L,
  f: LineupFilterState,
  ctx: LineupFilterContext<L>
) {
  if (f.onlyFavorites && !ctx.isFavorite(l)) return false
  if (f.heroId && !l.heroes.some((h) => h.heroId === f.heroId)) return false
  if (f.author && l.author !== f.author) return false
  if (f.hideStale && ctx.isStale(l)) return false
  if (!qualityPasses(l.quality, f.quality)) return false
  const kw = f.keyword.trim().toLowerCase()
  if (!kw) return true
  if (l.name.toLowerCase().includes(kw)) return true
  return l.heroes.some((h) => ctx.heroName(h.heroId)?.toLowerCase().includes(kw) ?? false)
}

/** 工具条上「英雄 / 来源」筛选胶囊里显示的启用个数 */
export function extraFilterCount(f: Pick<LineupFilterState, 'heroId' | 'author'>) {
  return Number(!!f.heroId) + Number(!!f.author)
}

export type DataHealth = 'ok' | 'warn' | 'bad' | 'loading'

/**
 * 「数据状态」胶囊的灯：
 * - bad：没数据且出错
 * - warn：显示的是缓存 / 上次的数据（连不上），或「近 N 天」过滤后几乎没剩
 * - loading：第一次获取中
 * - ok：其它
 */
export function lineupDataHealth(s: {
  count: number
  error?: string | null
  isLoading?: boolean
  ageHint?: string | null
}): DataHealth {
  if (!s.count && s.isLoading) return 'loading'
  if (!s.count && s.error) return 'bad'
  if (s.error || s.ageHint) return 'warn'
  return 'ok'
}

/** 两栏（列表 + 右侧 440 详情栏）按内容区宽度判断，不按窗口宽度；列表要放下单行阵容（约 900）所以是 1360 */
export const LINEUP_SPLIT_MIN_WIDTH = 1360
export function isSplitLayout(containerWidth: number, min = LINEUP_SPLIT_MIN_WIDTH) {
  return containerWidth >= min
}

/** 「2026-12-16 11:16:16」→ 今天 / 昨天 / 12-16 + 时间（腾讯时间是北京时间） */
export function shortLineupTime(s: string | null | undefined, now = new Date()) {
  if (!s || s.length < 16) return ''
  const day = s.slice(0, 10)
  const pad = (n: number) => String(n).padStart(2, '0')
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const y = new Date(now.getTime() - 86400000)
  const time = s.slice(11, 16)
  if (day === fmt(now)) return `今天 ${time}`
  if (day === fmt(y)) return `昨天 ${time}`
  return `${s.slice(5, 10)} ${time}`
}
