import { parseCstTime } from './lineup-freshness'

/**
 * 腾讯阵容库（lineup_total.json）的变化检测。
 *
 * 不能只看文件头的 version/time：腾讯改了阵容也不一定更新这些字段（19.2 时仍是 16.24）。
 * 这里按每套阵容的 id + 内容哈希比较，并取所有阵容 update_time 的最大值作为「腾讯数据最近更新」。
 */

/** FNV-1a 32 位哈希（够用来判断内容是否变化，不用于安全） */
export function hashText(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function contentHash(data: unknown) {
  return hashText(JSON.stringify(data ?? null))
}

function rawItems(raw: any): any[] {
  return Array.isArray(raw?.lineup_list) ? raw.lineup_list : []
}

/** 每套阵容一个签名：id → 内容哈希（排除点赞数这类和阵容本身无关、经常跳动的字段） */
const VOLATILE_KEYS = new Set(['like', 'sortID'])
export function lineupSignatures(raw: any): Map<string, string> {
  const m = new Map<string, string>()
  for (const item of rawItems(raw)) {
    if (!item || item.id == null) continue
    const stable: Record<string, unknown> = {}
    for (const k of Object.keys(item).sort()) if (!VOLATILE_KEYS.has(k)) stable[k] = item[k]
    m.set(String(item.id), contentHash(stable))
  }
  return m
}

/** 所有阵容里最新的 update_time（北京时间文本），没有为空串 */
export function maxLineupUpdateTime(raw: any): string {
  let best = ''
  let bestMs = 0
  for (const item of rawItems(raw)) {
    const s = String(item?.update_time || item?.rel_time || '')
    const ms = parseCstTime(s) ?? 0
    if (ms > bestMs) {
      bestMs = ms
      best = s
    }
  }
  return best
}

export interface LineupDiff {
  total: number
  added: number
  changed: number
  removed: number
  /** 新增 + 变动的阵容 id */
  changedIds: string[]
  /** 远端最新 update_time */
  latest: string
}

export function diffLineups(oldRaw: any, newRaw: any): LineupDiff {
  const before = lineupSignatures(oldRaw)
  const after = lineupSignatures(newRaw)
  let added = 0
  let changed = 0
  const changedIds: string[] = []
  for (const [id, sig] of after) {
    const old = before.get(id)
    if (old === undefined) {
      added++
      changedIds.push(id)
    } else if (old !== sig) {
      changed++
      changedIds.push(id)
    }
  }
  let removed = 0
  for (const id of before.keys()) if (!after.has(id)) removed++
  return { total: after.size, added, changed, removed, changedIds, latest: maxLineupUpdateTime(newRaw) }
}

export const hasLineupChanges = (d: LineupDiff) => d.added + d.changed + d.removed > 0

/**
 * CDN 某个节点还没回源时可能返回比本地缓存更旧的文件：
 * 新文件最新 update_time 早于本地缓存的，视为旧副本，不覆盖缓存。
 */
export function isOlderLineupCopy(cachedRaw: any, fetchedRaw: any) {
  const a = parseCstTime(maxLineupUpdateTime(cachedRaw)) ?? 0
  const b = parseCstTime(maxLineupUpdateTime(fetchedRaw)) ?? 0
  return a > 0 && b > 0 && b < a
}

/** 手动「获取最新」结果的提示文字 */
export function lineupRefreshMessage(d: LineupDiff | null, latestFallback = '') {
  const latest = (d?.latest || latestFallback).slice(0, 16)
  if (d && hasLineupChanges(d)) {
    const parts = [`新增 ${d.added}`, `变动 ${d.changed}`]
    if (d.removed) parts.push(`下架 ${d.removed}`)
    return `已更新 ${d.added + d.changed} 套（${parts.join(' / ')}）`
  }
  return latest ? `已是最新（腾讯数据最近更新 ${latest}）` : '已是最新'
}
