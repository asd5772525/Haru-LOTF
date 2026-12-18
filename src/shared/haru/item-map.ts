/**
 * 1.6.40：装备 id 按地图换成「这张地图商店里买得到」的那一个。
 *
 * 英雄联盟同一件装备在不同模式有不同 id（后四位相同，前面加两位前缀）：
 *   22xxxx 斗魂竞技场（地图 30）、12xxxx / 99xxxx 嚎哭深渊专属（如 126697 狂妄、124011 花晓之剑）、
 *   66xxxx / 32xxxx 召唤师峡谷专属变体（如 663039 阿塔玛的清算）、77xxxx 经典峡谷（地图 453）的老装备。
 * 数据源（掌盟 / OP.GG）一般给基础 id；写装备页前按目标地图换一次：
 *   1. 先还原「升级后买不到」的装备（魔切 → 魔宗、炽天使 → 大天使、凛冬之临 → 末日寒冬、歌之权冠 → 耳语头环）；
 *   2. 再查生成好的对照表（scripts/gen-item-map-variants.py，来自 Data Dragon）；
 *   3. 表里没有、又是带前缀的 id → 去掉前缀用基础 id（新版本新出的竞技场 / 经典变体，基础 id 一般都能买）。
 * 其它地图（21 极限闪击等）没有可靠的数据，只做第 1 步和去掉竞技场 / 经典前缀。
 */
import { ITEM_MAP_VARIANTS } from './item-map-variants'

/** 升级形态 → 可购买形态（后四位） */
const RECIPE_BASE: Record<number, number> = {
  3042: 3004, // 魔切 → 魔宗
  3040: 3003, // 炽天使之拥 → 大天使之杖
  3121: 3119, // 凛冬之临 → 末日寒冬
  2530: 2526 // 歌之权冠 → 耳语头环
}

const MODE_PREFIXES = new Set([12, 22, 32, 44, 66, 77, 99])

export const itemFamily = (id: number) => (id >= 100000 ? id % 10000 : id)
export const itemPrefix = (id: number) => (id >= 100000 ? Math.floor(id / 10000) : 0)

/** 升级形态还原成可购买形态（保留前缀：323042 → 323004） */
export function restoreRecipeId(id: number): number {
  const fam = itemFamily(id)
  const to = RECIPE_BASE[fam]
  if (!to) return id
  return id >= 100000 ? itemPrefix(id) * 10000 + to : to
}

export function normalizeItemForMap(id: number, mapId: number | null | undefined): number {
  if (!Number.isFinite(id) || id <= 0) return id
  let x = restoreRecipeId(id)
  const table = mapId === 11 || mapId === 12 ? ITEM_MAP_VARIANTS[mapId] : null
  if (table) {
    const t = table[x]
    if (t) return t
    // 对照表之后新出的变体：去掉前缀
    if (itemPrefix(x) && MODE_PREFIXES.has(itemPrefix(x))) {
      const base = itemFamily(x)
      return table[base] ?? base
    }
    return x
  }
  // 其它地图：竞技场 / 经典峡谷的变体一定不对，换成基础 id
  const p = itemPrefix(x)
  if (p === 22 || p === 44 || p === 77) x = itemFamily(x)
  return x
}
