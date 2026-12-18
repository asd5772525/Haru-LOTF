/**
 * 1.6.38：大乱斗选人后把推荐出装写进客户端装备页（LCU /lol-item-sets/v1/item-sets/{summonerId}/sets）。
 *
 * 规则：
 * - 只动 Haru 自己的装备页（标题以「[Haru]」开头，或 uid 以 haru- 开头）；用户自己的装备页原样保留；
 * - 同一时间只保留当前英雄的 Haru 装备页（换英雄就整批替换），避免越积越多；
 * - 装备页只关联这个英雄（associatedChampions）。
 * 1.6.40：一个英雄可以写多套（每个流派一套，「[Haru] 厄运小姐 · AD 暴击」「… · AP 法强」），
 *   并关联当前模式的地图（associatedMaps：大乱斗 12、无限火力等峡谷模式 11）。
 * 1.6.44：「导入的出装没有默认显示」——
 *   - sortrank 是**降序**排的（数字大的排前面，见 LoL Wiki「Item set」）。1.6.40 写的是 0 / 1 / 2，
 *     结果第一套（推荐流派）排在最后，用户自己的装备页也可能排在 Haru 前面；
 *     现在用 haruItemSetSortrank：第一套最大，依次递减，且都高于客户端里手建的装备页；
 *   - 大乱斗类地图：海克斯大乱斗的三张桥（嚎哭深渊 / 屠夫之桥 / 莲华栈桥）在对局里都是地图 12（换皮），
 *     老的屠夫之桥是 14，一起关联上（haruAssociatedMaps），避免地图对不上时整个「装备页」页签不出现。
 */

export const HARU_ITEM_SET_PREFIX = '[Haru]'
export const HARU_ITEM_SET_UID_PREFIX = 'haru-'

export interface LcuItemSetBlock {
  type: string
  items: { id: string; count: number }[]
  hideIfSummonerSpell: string
  showIfSummonerSpell: string
}

export interface LcuItemSet {
  uid: string
  title: string
  type: string
  map: string
  mode: string
  sortrank: number
  startedFrom: string
  associatedChampions: number[]
  associatedMaps: number[]
  preferredItemSlots: unknown[]
  blocks: LcuItemSetBlock[]
  [k: string]: unknown
}

export interface LcuItemSetsPayload {
  accountId?: number
  itemSets: LcuItemSet[]
  timestamp?: number
  [k: string]: unknown
}

export function isHaruItemSet(s: { title?: unknown; uid?: unknown } | null | undefined) {
  if (!s) return false
  return (
    (typeof s.title === 'string' && s.title.startsWith(HARU_ITEM_SET_PREFIX)) ||
    (typeof s.uid === 'string' && s.uid.startsWith(HARU_ITEM_SET_UID_PREFIX))
  )
}

/** sortrank 基数：客户端手建的装备页一般是 0 附近的小数字，Haru 的排在它们前面 */
export const HARU_SORTRANK_BASE = 100000

/** 第 index 套（0 起）的 sortrank：降序排列，第一套（推荐流派）最大 */
export function haruItemSetSortrank(index: number): number {
  const i = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0
  return HARU_SORTRANK_BASE - i
}

/** 大乱斗类地图：12 嚎哭深渊（含屠夫之桥 / 莲华栈桥换皮）、14 老屠夫之桥 */
export const ARAM_MAP_IDS = [12, 14] as const

/**
 * 装备页要关联的地图。null / 0 = 不限地图（空数组）。
 * 大乱斗类（12 / 14）两张都关联；其它地图只关联它自己。
 */
export function haruAssociatedMaps(mapId: number | null | undefined): number[] {
  if (!mapId || !Number.isFinite(mapId) || mapId <= 0) return []
  if ((ARAM_MAP_IDS as readonly number[]).includes(mapId)) return [...ARAM_MAP_IDS]
  return [mapId]
}

export function haruItemSetTitle(championName: string, sourceLabel?: string) {
  return `${HARU_ITEM_SET_PREFIX} ${championName || '英雄'}${sourceLabel ? ` · ${sourceLabel}` : ''}`
}

/** 分组（标题 + 装备 id）→ 一套 LCU 装备页；空分组和重复装备去掉 */
export function buildHaruItemSet(opts: {
  championId: number
  championName: string
  groups: { title: string; items: number[] }[]
  sourceLabel?: string
  /** 装备 id 映射（比如大乱斗专属装备还原成普通 id） */
  mapItem?: (id: number) => number
  /** 1.6.40：同一英雄多套时区分 uid（haru-<英雄>-<后缀>） */
  uidSuffix?: string
  /** 1.6.40：关联地图；空 = 不限 */
  associatedMaps?: number[]
  sortrank?: number
}): LcuItemSet | null {
  const mapItem = opts.mapItem ?? ((i: number) => i)
  const blocks: LcuItemSetBlock[] = []
  for (const g of opts.groups) {
    const seen = new Set<number>()
    const items: { id: string; count: number }[] = []
    for (const raw of g.items) {
      const id = mapItem(raw)
      if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue
      seen.add(id)
      items.push({ id: String(id), count: 1 })
    }
    if (items.length) {
      blocks.push({ type: g.title, items, hideIfSummonerSpell: '', showIfSummonerSpell: '' })
    }
  }
  if (!blocks.length || !opts.championId) return null
  return {
    uid: `${HARU_ITEM_SET_UID_PREFIX}${opts.championId}${opts.uidSuffix ? `-${opts.uidSuffix}` : ''}`,
    title: haruItemSetTitle(opts.championName, opts.sourceLabel),
    type: 'custom',
    map: 'any',
    mode: 'any',
    sortrank: opts.sortrank ?? haruItemSetSortrank(0),
    startedFrom: 'blank',
    associatedChampions: [opts.championId],
    associatedMaps: opts.associatedMaps ?? [],
    preferredItemSlots: [],
    blocks
  }
}

/** 把新的 Haru 装备页合进客户端已有的装备页：去掉旧的 Haru 页，用户的页原样保留，Haru 页放最前 */
export function mergeHaruItemSet(
  existing: LcuItemSetsPayload | null | undefined,
  set: LcuItemSet | null,
  now = Date.now()
): LcuItemSetsPayload {
  return mergeHaruItemSets(existing, set ? [set] : [], now)
}

/** 1.6.40：多套版本。旧的 Haru 页全部去掉（不管哪个英雄），新的按顺序放最前；uid 重复的只留第一个 */
export function mergeHaruItemSets(
  existing: LcuItemSetsPayload | null | undefined,
  sets: (LcuItemSet | null)[],
  now = Date.now()
): LcuItemSetsPayload {
  const kept = (existing?.itemSets ?? []).filter((s) => !isHaruItemSet(s))
  const seen = new Set<string>()
  const fresh: LcuItemSet[] = []
  for (const s of sets) {
    if (!s || seen.has(s.uid)) continue
    seen.add(s.uid)
    fresh.push(s)
  }
  return {
    ...(existing ?? {}),
    itemSets: [...fresh, ...kept],
    timestamp: now
  }
}

/** 「每个英雄最多写入 N 套」：1–5，默认 3 */
export const clampItemSetLimit = (n: unknown) => {
  const v = Math.round(Number(n))
  return Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : 3
}

/** 标题去重：两套流派名字一样时第二套加序号（数据里已经区分过，这里兜底） */
export function uniqueTitles(labels: string[]): string[] {
  const seen = new Map<string, number>()
  return labels.map((l) => {
    const n = (seen.get(l) ?? 0) + 1
    seen.set(l, n)
    return n > 1 ? `${l} ${n}` : l
  })
}
