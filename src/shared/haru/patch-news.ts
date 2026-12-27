/**
 * 版本资讯：把大乱斗公告（news.ts AramPatchNotes）和云顶公告（tft-patch.ts TftPatchNotes）
 * 整理成同一种分组列表，界面用一套组件显示（每条默认一行，点开看全文）。
 *
 * 大乱斗：英雄调整 / 海克斯·强化 / 装备 / 其他
 * 云顶：英雄（按费用）/ 羁绊 / 装备·强化 / 系统
 */
import type { AramPatchNotes, PatchGroup, PatchTag } from './news'
import type { TftPatchChange, TftPatchDir, TftPatchExtra, TftPatchNotes } from './tft-patch'

export type NewsDir = 'buff' | 'nerf' | 'adjust' | 'new'

export interface NewsEntry {
  id: string
  name: string
  dir: NewsDir
  /** 折叠时显示的一行 */
  summary: string
  /** 展开后的全文（改动行） */
  lines: string[]
  /** 设计师说明 */
  note?: string
  /** 大乱斗英雄的英雄 ID（显示头像） */
  championId?: number
  /** 云顶弈子的名字（界面按名字找头像） */
  chessName?: string
  /** 小标签：如「强化符文」「神器」「BUG修复」 */
  sub?: string
}

export interface NewsSubgroup {
  key: string
  title: string
  entries: NewsEntry[]
}

export interface NewsGroup {
  key: string
  title: string
  /** 只有一个无标题小组时直接列条目；云顶英雄按费用分小组 */
  subgroups: NewsSubgroup[]
  /** 补充说明（如「全模式通用，大乱斗同样生效」） */
  hint?: string
}

export interface NewsHeader {
  version: string
  publishedAt: string
  url: string
}

export const NEWS_DIR_TEXT: Record<NewsDir, string> = {
  buff: '增强',
  nerf: '削弱',
  adjust: '调整',
  new: '新增'
}

const tagDir = (t: PatchTag | null): NewsDir =>
  t === '增强' ? 'buff' : t === '削弱' ? 'nerf' : t === '新增' ? 'new' : 'adjust'

const tftDir = (d: TftPatchDir): NewsDir => d

/** 一行摘要：第一条改动行，太长截断 */
export function summaryOf(lines: string[], note?: string, max = 60) {
  const s = (lines.find((l) => l.trim()) ?? note ?? '').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

export const groupCount = (g: NewsGroup) => g.subgroups.reduce((n, s) => n + s.entries.length, 0)

function aramGroupKey(title: string): 'hero' | 'hex' | 'items' | 'other' {
  if (/英雄/.test(title)) return 'hero'
  if (/强化|海克斯|符文/.test(title)) return 'hex'
  if (/装备/.test(title)) return 'items'
  return 'other'
}

function aramEntries(g: PatchGroup, prefix: string, sub?: string): NewsEntry[] {
  const out: NewsEntry[] = g.entries.map((e, i) => ({
    id: `${prefix}:${i}:${e.name}`,
    name: e.name,
    dir: tagDir(e.tag),
    summary: summaryOf(e.lines),
    lines: e.lines,
    ...(e.championId ? { championId: e.championId } : {}),
    ...(sub ? { sub } : {})
  }))
  g.bullets.forEach((b, i) =>
    out.push({
      id: `${prefix}:b${i}`,
      name: '',
      dir: 'adjust',
      summary: summaryOf([b]),
      lines: [b],
      ...(sub ? { sub } : {})
    })
  )
  return out
}

/** 大乱斗公告 → 英雄调整 / 海克斯·强化 / 装备 / 其他 */
export function groupAramPatch(p: AramPatchNotes | null | undefined): NewsGroup[] {
  if (!p) return []
  const buckets: Record<'hero' | 'hex' | 'items' | 'other', NewsEntry[]> = {
    hero: [],
    hex: [],
    items: [],
    other: []
  }
  p.groups.forEach((g, gi) => {
    const key = aramGroupKey(g.title)
    buckets[key].push(...aramEntries(g, `aram${gi}`, key === 'other' ? g.title : undefined))
  })
  if (p.items) buckets.items.push(...aramEntries(p.items, 'items'))
  const groups: NewsGroup[] = [
    {
      key: 'hero',
      title: '英雄调整',
      subgroups: [{ key: 'all', title: '', entries: buckets.hero }]
    },
    {
      key: 'hex',
      title: '海克斯 / 强化',
      subgroups: [{ key: 'all', title: '', entries: buckets.hex }]
    },
    {
      key: 'items',
      title: '装备',
      hint: '全模式通用，大乱斗同样生效',
      subgroups: [{ key: 'all', title: '', entries: buckets.items }]
    },
    { key: 'other', title: '其他', subgroups: [{ key: 'all', title: '', entries: buckets.other }] }
  ]
  return groups.filter((g) => groupCount(g) > 0)
}

const COST_TITLE = (c: number) => (c >= 5 ? '5 费及以上' : `${c} 费`)

/**
 * 云顶公告 → 英雄（按费用）/ 羁绊 / 装备·强化 / 系统。
 * costOf：公告没写费用时用资料库补（按名字）。
 */
export function groupTftPatch(
  p: TftPatchNotes | null | undefined,
  costOf: (name: string) => number | undefined = () => undefined
): NewsGroup[] {
  if (!p) return []
  const entry = (c: TftPatchChange | TftPatchExtra, id: string, sub?: string): NewsEntry => ({
    id,
    name: c.name,
    dir: tftDir(c.dir),
    summary: summaryOf(c.lines, c.note),
    lines: c.lines,
    ...(c.note ? { note: c.note } : {}),
    ...(sub ? { sub } : {})
  })

  const byCost = new Map<number, NewsEntry[]>()
  const traits: NewsEntry[] = []
  p.changes.forEach((c, i) => {
    if (c.kind === 'trait') {
      traits.push(entry(c, `t:${i}:${c.name}`))
      return
    }
    const cost = c.cost ?? costOf(c.name) ?? 0
    const e = { ...entry(c, `c:${i}:${c.name}`), chessName: c.name }
    const list = byCost.get(cost) ?? []
    list.push(e)
    byCost.set(cost, list)
  })
  const heroSubs: NewsSubgroup[] = [...byCost.entries()]
    .sort((a, b) => (a[0] || 99) - (b[0] || 99))
    .map(([cost, entries]) => ({
      key: `cost${cost}`,
      title: cost ? COST_TITLE(cost) : '其它',
      entries
    }))

  const items: NewsEntry[] = []
  const system: NewsEntry[] = []
  ;(p.extras ?? []).forEach((x, i) => {
    const id = `x:${i}:${x.name}`
    if (x.section === '强化符文' || x.section === '装备' || x.section === '神器') {
      items.push(entry(x, id, x.section))
    } else {
      system.push(entry(x, id, x.section === '系统改动' ? '系统' : x.section))
    }
  })

  const groups: NewsGroup[] = [
    { key: 'hero', title: '英雄', subgroups: heroSubs },
    { key: 'trait', title: '羁绊', subgroups: [{ key: 'all', title: '', entries: traits }] },
    { key: 'items', title: '装备 / 强化', subgroups: subBy(items) },
    { key: 'system', title: '系统', subgroups: subBy(system) }
  ]
  return groups.filter((g) => groupCount(g) > 0)
}

/** 按 sub 标签分小组（保持出现顺序） */
function subBy(entries: NewsEntry[]): NewsSubgroup[] {
  const m = new Map<string, NewsEntry[]>()
  for (const e of entries) {
    const k = e.sub ?? ''
    m.set(k, [...(m.get(k) ?? []), e])
  }
  return [...m.entries()].map(([k, list]) => ({ key: k || 'all', title: k, entries: list }))
}

export interface NewsFilter {
  /** 只看增强 / 只看削弱 */
  dir?: 'buff' | 'nerf' | null
  /** 搜索：名字、改动行、说明 */
  q?: string
}

/** 过滤后去掉空的小组和组 */
export function filterNewsGroups(groups: NewsGroup[], f: NewsFilter): NewsGroup[] {
  const q = (f.q ?? '').trim().toLowerCase()
  const keep = (e: NewsEntry) => {
    if (f.dir && e.dir !== f.dir) return false
    if (!q) return true
    return [e.name, e.note ?? '', e.sub ?? '', ...e.lines].some((s) => s.toLowerCase().includes(q))
  }
  return groups
    .map((g) => ({
      ...g,
      subgroups: g.subgroups
        .map((s) => ({ ...s, entries: s.entries.filter(keep) }))
        .filter((s) => s.entries.length)
    }))
    .filter((g) => g.subgroups.length)
}

/** 各方向条数（筛选按钮上的数字） */
export function dirCounts(groups: NewsGroup[]) {
  const c = { buff: 0, nerf: 0, all: 0 }
  for (const g of groups)
    for (const s of g.subgroups)
      for (const e of s.entries) {
        c.all++
        if (e.dir === 'buff') c.buff++
        if (e.dir === 'nerf') c.nerf++
      }
  return c
}

export const aramHeader = (p: AramPatchNotes | null | undefined): NewsHeader | null =>
  p ? { version: p.version, publishedAt: p.publishedAt, url: p.url } : null
export const tftHeader = (p: TftPatchNotes | null | undefined): NewsHeader | null =>
  p ? { version: p.version, publishedAt: p.publishedAt, url: p.url } : null
