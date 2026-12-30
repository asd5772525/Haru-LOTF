/**
 * 1.6.69：指挥台「城邦」主题；1.6.80 拆成数据驱动：
 *   - themes/<key>.ts：每个主题一个文件（配色、叫法、出身英雄、角饰）
 *   - themes/index.ts：注册表（顺序 = 按日期轮换的顺序）
 * 这里只放纯函数（可测），渲染在 views/hub/Hub.vue 和 views/hub/parts/*。
 */
import { THEME_LIST } from './themes'
import type { RegionTheme as RegionThemeOf } from './types'

export * from './types'
export * from './comp'

export type RegionKey = (typeof THEME_LIST)[number]['key']
export type RegionTheme = RegionThemeOf<RegionKey>

export const REGION_KEYS = THEME_LIST.map((t) => t.key) as readonly RegionKey[]

export const REGION_THEMES = Object.fromEntries(THEME_LIST.map((t) => [t.key, t])) as Record<
  RegionKey,
  RegionTheme
>

const CHAMPION_REGION = new Map<number, RegionKey>()
for (const t of THEME_LIST) for (const id of t.champions) CHAMPION_REGION.set(id, t.key)

/** 英雄出身城邦（来自官方宇宙站阵营；1.6.79：无阵营的英雄归「符文之地 · 无归属」） */
export function championRegion(id: number | null | undefined): RegionKey | null {
  return (id && CHAMPION_REGION.get(id)) || null
}

/** 没有英雄可依据时：按日期轮换（同一天固定一个城邦） */
export function dailyRegion(ts: number): RegionKey {
  const d = new Date(ts)
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  return REGION_KEYS[((day % REGION_KEYS.length) + REGION_KEYS.length) % REGION_KEYS.length]
}

export const isRegionKey = (v: unknown): v is RegionKey => REGION_KEYS.includes(v as RegionKey)

/**
 * 1.6.82 城邦规则（用户 2026-12-29）：城邦 = 「拿到的英雄」的出身（大乱斗分到 / 选人锁定的英雄）。
 * 拿到新英雄之前一直保持（跨会话，存本机设置）；第一次打开 = 符文之地；云顶没有英雄，保持上一次。
 * 不认识的英雄（新英雄、无阵营）= 符文之地。
 */
export function obtainedRegion(championId: number | null | undefined): RegionKey | null {
  if (!championId || championId <= 0) return null
  return championRegion(championId) ?? 'runeterra'
}

/** 选城邦：手动指定 > 当前拿到的英雄出身 > 存下来的城邦 > 符文之地 */
export function pickRegion(opts: {
  manual?: string | null
  championId?: number | null
  last?: string | null
  /** 1.6.82 起不再按日期轮换，保留参数只为兼容旧调用 */
  now?: number
}): RegionKey {
  if (isRegionKey(opts.manual)) return opts.manual
  const byChamp = obtainedRegion(opts.championId)
  if (byChamp) return byChamp
  if (isRegionKey(opts.last)) return opts.last
  return 'runeterra'
}

/** 要存下来的城邦：拿到英雄时 = 它的出身；没拿到（云顶 / 大厅）= 保持原来存的 */
export function regionToSave(championId: number | null | undefined, saved: string | null) {
  return obtainedRegion(championId) ?? (isRegionKey(saved) ? saved : null)
}
