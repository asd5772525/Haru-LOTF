/**
 * 1.6.38：大乱斗选人后把推荐出装写进客户端装备页（LCU /lol-item-sets/v1/item-sets/{summonerId}/sets）。
 *
 * 规则：
 * - 只动 Haru 自己的装备页（标题以「[Haru]」开头，或 uid 以 haru- 开头）；用户自己的装备页原样保留；
 * - 同一时间只保留一套 Haru 装备页（换英雄就替换掉上一套），避免越积越多；
 * - 装备页只关联这个英雄（associatedChampions），地图不限（大乱斗 / 海克斯大乱斗都能看到）。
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
    uid: `${HARU_ITEM_SET_UID_PREFIX}${opts.championId}`,
    title: haruItemSetTitle(opts.championName, opts.sourceLabel),
    type: 'custom',
    map: 'any',
    mode: 'any',
    sortrank: 0,
    startedFrom: 'blank',
    associatedChampions: [opts.championId],
    associatedMaps: [],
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
  const kept = (existing?.itemSets ?? []).filter((s) => !isHaruItemSet(s))
  return {
    ...(existing ?? {}),
    itemSets: set ? [set, ...kept] : kept,
    timestamp: now
  }
}
