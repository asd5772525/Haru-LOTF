/**
 * 1.6.42 云顶强化符文榜（只在主窗口「云顶 › 强化」显示，小窗不显示任何强化信息）。
 * 注意：强化榜违反 Riot 第三方工具政策，用户已明确接受风险；不要把这些数据带进对局中的任何界面。
 *
 * 数据源（按顺序）：
 * 1. 掌盟 tft_augment_rank（lol.qq.com 用的接口）。2026-12-18 实测未登录返回
 *    result 101「访问受限 / not in white list, invalid acctype」，需要 QQ/微信登录态，Haru 拿不到；
 *    保留请求，接口放开时自动用上。
 * 2. 掌盟「阵容内强化」汇总：高分段热门阵容详情（tft_lineup_all_detail）里每套阵容
 *    均名最好的几个强化（augment_data），按场次加权合并。只覆盖热门阵容里出现过的强化，
 *    没有前四率 / 吃鸡率，界面会标明。
 */

import { zmDataWith } from './meta-lineups'

export type AugmentTierPart = '0' | '1' | '255'

export interface AugmentRow {
  /** 强化 key（DA_PortableForge），对应 hex.js 的 augments */
  id: string
  /** 样本场数 */
  games: number
  avgRank: number | null
  top4: number | null
  top1: number | null
  /** 选取率 0–1 */
  pickRate: number | null
  /** 汇总源：出现在几套阵容里 */
  lineups?: number
  /** 汇总源：2-1 / 3-2 / 4-2 选时的均名 */
  stageAvg?: [number | null, number | null, number | null]
  /** 名次变化（正数 = 变好），没有为 null */
  trend: number | null
}

export interface AugmentRankResult {
  source: 'zm-augment-rank' | 'zm-lineup-aggregate'
  sourceLabel: string
  tierPart: AugmentTierPart
  tierLabel: string
  statDate: string
  period: string
  /** 样本场数（汇总源 = 覆盖阵容的场次合计） */
  sample: number
  fetchedAt: number
  rows: AugmentRow[]
  /** 界面说明（例如汇总源没有前四率） */
  note?: string
  /** 掌盟强化榜为什么没用上 */
  primaryError?: string
  fromCache?: boolean
  error?: string
}

export const AUGMENT_TIER_LABEL: Record<AugmentTierPart, string> = {
  '0': '大师以上',
  '1': '钻石以上',
  '255': '全部段位'
}

/** 掌盟强化榜 tier 参数（lol.qq.com 前端传字符串，空 = 全部） */
const ZM_AUGMENT_TIER: Record<AugmentTierPart, string> = { '0': 'MASTER', '1': 'DIAMOND', '255': '' }

const ymd = (ms: number) => new Date(ms + 8 * 3600_000).toISOString().slice(0, 10)

/** tft_augment_rank 请求参数（tftdatalib.umd.js：stime / etime 必填，YYYY-MM-DD） */
export function zmAugmentRankParams(tier: AugmentTierPart, version: string, now = Date.now()) {
  return {
    version,
    stime: ymd(now - 3 * 86400_000),
    etime: ymd(now),
    tier: ZM_AUGMENT_TIER[tier],
    level: '',
    emblemCount: '',
    artifactCount: '',
    radiantCount: '',
    threeStarCount: '',
    filterOptions: '',
    queueId: JSON.stringify(['1100']),
    minSampleSize: '1',
    limit: '500'
  }
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const x = Number(v)
  return Number.isFinite(x) ? x : null
}
const rate = (v: unknown) => {
  const x = num(v)
  if (x === null) return null
  return x > 1 ? x / 100 : x
}

/**
 * 解析 tft_augment_rank。接口需要登录，没拿到过真实响应：按掌盟同族接口（tft_hero_rank 返回
 * avg_rank / top1_cnt / top4_cnt / total / unit_rate / avg_rank_delta）的字段名宽松解析。
 */
export function parseZmAugmentRank(raw: any): { rows: AugmentRow[]; error?: string } {
  if (!raw) return { rows: [], error: '无响应' }
  if (Number(raw.result) !== 0) return { rows: [], error: `${raw.msg || '失败'}（${raw.err_msg || raw.result}）` }
  const list: any[] = Array.isArray(raw.data)
    ? raw.data
    : Array.isArray(raw.data?.list)
      ? raw.data.list
      : Array.isArray(raw.data?.rows)
        ? raw.data.rows
        : []
  const rows: AugmentRow[] = []
  for (const r of list) {
    const id = String(r.augment_id ?? r.rune_id ?? r.unit_id ?? r.id ?? '')
    if (!id) continue
    const total = num(r.total ?? r.use_num ?? r.count) ?? 0
    const t1c = num(r.top1_cnt)
    const t4c = num(r.top4_cnt)
    rows.push({
      id,
      games: total,
      avgRank: num(r.avg_rank ?? r.avgRank),
      top4: t4c !== null && total ? t4c / total : rate(r.top_4_rate ?? r.top4_rate ?? r.top4),
      top1: t1c !== null && total ? t1c / total : rate(r.top_1_rate ?? r.top1_rate ?? r.top1),
      pickRate: rate(r.unit_rate ?? r.use_rate ?? r.pick_rate),
      trend: (() => {
        const d = num(r.avg_rank_delta)
        return d === null ? null : -d
      })()
    })
  }
  return rows.length ? { rows } : { rows, error: '强化榜为空' }
}

/** 从一套阵容详情里取强化（只给强化榜汇总用；阵容 / 小窗里从不使用） */
export function extractLineupAugments(raw: any) {
  const d = zmDataWith(raw, 'augment_data')
  const list: any[] = Array.isArray(d?.augment_data) ? d.augment_data : []
  return list
    .map((a) => ({
      id: String(a?.rune_id ?? ''),
      avgRank: num(a?.info?.avg_rank),
      useRate: num(a?.info?.use_rate) ?? 0,
      games: num(a?.info?.use_num) ?? 0,
      stage: [num(a?.info?.['1_avg_rank']), num(a?.info?.['2_avg_rank']), num(a?.info?.['3_avg_rank'])].map((x) =>
        x ? x : null
      ) as [number | null, number | null, number | null]
    }))
    .filter((a) => a.id && a.games > 0 && a.avgRank !== null)
}

/** 多套阵容的强化按场次加权合并 */
export function aggregateLineupAugments(
  perLineup: { games: number; augments: ReturnType<typeof extractLineupAugments> }[]
): { rows: AugmentRow[]; sample: number } {
  const acc = new Map<
    string,
    { games: number; rankSum: number; pickW: number; pickSum: number; lineups: number; st: [number, number][] }
  >()
  let sample = 0
  for (const l of perLineup) {
    if (!l.augments.length) continue
    sample += l.games
    for (const a of l.augments) {
      let x = acc.get(a.id)
      if (!x) {
        x = { games: 0, rankSum: 0, pickW: 0, pickSum: 0, lineups: 0, st: [[0, 0], [0, 0], [0, 0]] }
        acc.set(a.id, x)
      }
      x.games += a.games
      x.rankSum += a.games * (a.avgRank ?? 0)
      x.pickW += l.games
      x.pickSum += l.games * a.useRate
      x.lineups++
      a.stage.forEach((v, i) => {
        if (v) {
          x!.st[i][0] += v * a.games
          x!.st[i][1] += a.games
        }
      })
    }
  }
  const rows: AugmentRow[] = [...acc.entries()].map(([id, x]) => ({
    id,
    games: x.games,
    avgRank: x.games ? Math.round((x.rankSum / x.games) * 1000) / 1000 : null,
    top4: null,
    top1: null,
    pickRate: x.pickW ? x.pickSum / x.pickW : null,
    lineups: x.lineups,
    stageAvg: x.st.map(([s, n]) => (n ? Math.round((s / n) * 100) / 100 : null)) as AugmentRow['stageAvg'],
    trend: null
  }))
  rows.sort((a, b) => (a.avgRank ?? 9) - (b.avgRank ?? 9) || b.games - a.games)
  return { rows, sample }
}

// ---------------------------------------------------------------- 显示哪些行 / 列

/** 这条强化有没有任何统计值（场次 / 名次 / 比率 / 趋势 / 分阶段），全空的不显示 */
export function hasStats(r: AugmentRow): boolean {
  return (
    r.games > 0 ||
    r.avgRank !== null ||
    r.top4 !== null ||
    r.top1 !== null ||
    r.pickRate !== null ||
    r.trend !== null ||
    !!r.stageAvg?.some((x) => x !== null)
  )
}

export interface AugmentColumnVisibility {
  avgRank: boolean
  top4: boolean
  top1: boolean
  pickRate: boolean
  games: boolean
  trend: boolean
  stageAvg: boolean
}

/**
 * 用户 2026-12-18：一列全是空就不显示这一列。
 * 现在用热门阵容汇总时没有前四率 / 吃鸡率 / 趋势，这三列隐藏；
 * 掌盟 tft_augment_rank 以后能返回数据时这些列会自动出现。
 */
export function visibleAugmentColumns(rows: AugmentRow[]): AugmentColumnVisibility {
  return {
    avgRank: rows.some((r) => r.avgRank !== null),
    top4: rows.some((r) => r.top4 !== null),
    top1: rows.some((r) => r.top1 !== null),
    pickRate: rows.some((r) => r.pickRate !== null),
    games: rows.some((r) => r.games > 0),
    trend: rows.some((r) => r.trend !== null),
    stageAvg: rows.some((r) => !!r.stageAvg?.some((x) => x !== null))
  }
}

// ---------------------------------------------------------------- 排序

export type AugmentSortKey = 'avgRank' | 'top4' | 'top1' | 'pickRate' | 'games' | 'trend' | 'tier' | 'name'

export function sortAugmentRows<T extends AugmentRow & { name?: string; tier?: number }>(
  rows: T[],
  key: AugmentSortKey,
  desc: boolean
): T[] {
  const val = (r: T): number | string | null => {
    switch (key) {
      case 'name':
        return r.name ?? r.id
      case 'tier':
        return r.tier ?? 0
      default:
        return r[key] as number | null
    }
  }
  return [...rows].sort((a, b) => {
    const x = val(a)
    const y = val(b)
    // 没数据的永远排最后
    if (x === null && y === null) return 0
    if (x === null) return 1
    if (y === null) return -1
    const c = typeof x === 'string' ? x.localeCompare(String(y), 'zh') : (x as number) - (y as number)
    return desc ? -c : c
  })
}
