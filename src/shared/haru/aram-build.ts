/**
 * 大乱斗「推荐出装」统一视图：把掌盟（国服）和 OP.GG 的出装整理成同一种结构，
 * 界面只按这一种结构画：鞋 › 核心三件 › 后期可选（按胜率），换鞋，其它组合。
 * 同一时间只显示一个来源（resolveBuildSource）。
 */
import {
  type BuildVariant,
  type ItemClass,
  type TagsOf,
  type VariantInput,
  buildVariants
} from './item-variants'

export type BuildSource = 'tencent' | 'opgg'

export interface BuildItem {
  id: number
  /** 0–1；没有单件数据时为 null */
  winRate: number | null
  pickRate: number | null
}

export interface BuildCombo {
  ids: number[]
  winRate: number
  pickRate: number
  /** 「核心」「完整六神」「出门」 */
  tag: string
}

export interface AramBuildView {
  source: BuildSource
  /** 出门装（只有 OP.GG 有） */
  starter: BuildItem[]
  shoes: BuildItem | null
  shoesAlt: BuildItem[]
  /** 核心三件（按出装顺序） */
  core: BuildItem[]
  /** 核心三件作为一个组合的胜率 / 出场 */
  coreStats: { winRate: number; pickRate: number } | null
  /** 后期可选，按胜率从高到低 */
  late: BuildItem[]
  /** 其它出装组合（折叠） */
  combos: BuildCombo[]
  /** 1.6.40：多套出装时这一套的流派（「AD 暴击」等）；单套 / 旧数据没有 */
  variant?: { key: string; label: string; kind: ItemClass; popularity: number }
}

export interface TencentBuildLike {
  shoes: { id: number; pickRate: number; winRate: number }[]
  cores: { ids: number[]; pickRate: number; winRate: number }[]
  items: { id: number; pickRate: number; winRate: number }[]
  full: { ids: number[]; pickRate: number; winRate: number }[]
}

export interface OpggPickLike {
  ids: number[]
  win: number
  play: number
  pick_rate: number
}

export interface OpggBuildLike {
  starter_items?: OpggPickLike[] | null
  boots?: OpggPickLike[] | null
  core_items?: OpggPickLike[] | null
  last_items?: OpggPickLike[] | null
}

const LATE_LIMIT = 6

const byWin = (a: BuildItem, b: BuildItem) => (b.winRate ?? -1) - (a.winRate ?? -1)

export function fromTencentBuild(
  b: TencentBuildLike | null | undefined,
  opts: { isBoots?: (id: number) => boolean } = {}
): AramBuildView | null {
  if (!b) return null
  if (!b.cores.length && !b.items.length && !b.shoes.length) return null
  const shoeIds = new Set(b.shoes.map((s) => s.id))
  const isBoots = (id: number) => shoeIds.has(id) || !!opts.isBoots?.(id)
  const single = new Map(b.items.map((i) => [i.id, i]))
  const coreCombo = b.cores[0] ?? null
  const coreIds = (coreCombo?.ids ?? []).filter((id) => !isBoots(id)).slice(0, 3)
  const core: BuildItem[] = coreIds.map((id) => {
    const s = single.get(id)
    return { id, winRate: s?.winRate ?? null, pickRate: s?.pickRate ?? null }
  })
  const used = new Set(coreIds)
  const late = b.items
    .filter((i) => !used.has(i.id) && !isBoots(i.id))
    .map((i) => ({ id: i.id, winRate: i.winRate, pickRate: i.pickRate }))
    .sort(byWin)
    .slice(0, LATE_LIMIT)
  const shoes = b.shoes.map((s) => ({ id: s.id, winRate: s.winRate, pickRate: s.pickRate }))
  const combos: BuildCombo[] = [
    ...b.cores.slice(1, 4).map((c) => ({ ...c, tag: '核心' })),
    ...b.full.slice(0, 2).map((c) => ({ ...c, tag: '完整六神' }))
  ]
  return {
    source: 'tencent',
    starter: [],
    shoes: shoes[0] ?? null,
    shoesAlt: shoes.slice(1, 3),
    core,
    coreStats: coreCombo ? { winRate: coreCombo.winRate, pickRate: coreCombo.pickRate } : null,
    late,
    combos
  }
}

const wr = (p: OpggPickLike) => (p.play ? p.win / p.play : 0)

export function fromOpggBuild(d: OpggBuildLike | null | undefined): AramBuildView | null {
  if (!d) return null
  const starters = d.starter_items ?? []
  const boots = d.boots ?? []
  const cores = d.core_items ?? []
  const lasts = d.last_items ?? []
  if (!starters.length && !boots.length && !cores.length && !lasts.length) return null
  const shoes: BuildItem[] = boots
    .filter((b) => b.ids.length)
    .map((b) => ({ id: b.ids[0], winRate: wr(b), pickRate: b.pick_rate }))
  const coreCombo = cores[0] ?? null
  const coreIds = (coreCombo?.ids ?? []).slice(0, 3)
  const used = new Set(coreIds)
  const late = lasts
    .filter((l) => l.ids.length === 1 && !used.has(l.ids[0]))
    .map((l) => ({ id: l.ids[0], winRate: wr(l), pickRate: l.pick_rate }))
    .sort(byWin)
    .slice(0, LATE_LIMIT)
  const starter0 = starters[0]
  return {
    source: 'opgg',
    starter: starter0
      ? starter0.ids.map((id, i) =>
          i === 0
            ? { id, winRate: wr(starter0), pickRate: starter0.pick_rate }
            : { id, winRate: null, pickRate: null }
        )
      : [],
    shoes: shoes[0] ?? null,
    shoesAlt: shoes.slice(1, 3),
    core: coreIds.map((id) => ({ id, winRate: null, pickRate: null })),
    coreStats: coreCombo ? { winRate: wr(coreCombo), pickRate: coreCombo.pick_rate } : null,
    late,
    combos: [
      ...cores
        .slice(1, 4)
        .map((c) => ({ ids: c.ids, winRate: wr(c), pickRate: c.pick_rate, tag: '核心' })),
      ...starters
        .slice(1, 2)
        .map((c) => ({ ids: c.ids, winRate: wr(c), pickRate: c.pick_rate, tag: '出门' }))
    ]
  }
}

export interface SourceResolution {
  source: BuildSource | null
  /** 用户选的来源没有数据，自动换到另一个 */
  fallback: boolean
  /** 不可用的来源的原因，显示在切换按钮上 */
  unavailable: Partial<Record<BuildSource, string>>
}

/** 一次只用一个来源：用户偏好有数据就用偏好，否则用另一个 */
export function resolveBuildSource(
  preferred: BuildSource,
  has: Record<BuildSource, boolean>,
  loading: Partial<Record<BuildSource, boolean>> = {}
): SourceResolution {
  const unavailable: Partial<Record<BuildSource, string>> = {}
  if (!has.tencent && !loading.tencent) unavailable.tencent = '暂无'
  if (!has.opgg && !loading.opgg) unavailable.opgg = '暂无'
  const other: BuildSource = preferred === 'tencent' ? 'opgg' : 'tencent'
  if (has[preferred]) return { source: preferred, fallback: false, unavailable }
  if (loading[preferred]) return { source: null, fallback: false, unavailable }
  if (has[other]) return { source: other, fallback: true, unavailable }
  return { source: null, fallback: false, unavailable }
}

// ===== 1.6.40 多套出装 =====

export function tencentVariantInput(b: TencentBuildLike | null | undefined): VariantInput | null {
  if (!b || !b.cores.length) return null
  return {
    cores: b.cores.map((c) => ({ ids: c.ids, winRate: c.winRate, pickRate: c.pickRate })),
    fulls: b.full.map((c) => ({ ids: c.ids, winRate: c.winRate, pickRate: c.pickRate })),
    singles: b.items.map((i) => ({ id: i.id, winRate: i.winRate, pickRate: i.pickRate })),
    shoes: b.shoes.map((i) => ({ id: i.id, winRate: i.winRate, pickRate: i.pickRate }))
  }
}

export function opggVariantInput(d: OpggBuildLike | null | undefined): VariantInput | null {
  if (!d || !(d.core_items ?? []).length) return null
  const combo = (p: OpggPickLike) => ({ ids: p.ids, winRate: wr(p), pickRate: p.pick_rate })
  return {
    cores: (d.core_items ?? []).map(combo),
    singles: (d.last_items ?? [])
      .filter((l) => l.ids.length === 1)
      .map((l) => ({ id: l.ids[0], winRate: wr(l), pickRate: l.pick_rate })),
    shoes: (d.boots ?? [])
      .filter((b) => b.ids.length)
      .map((b) => ({ id: b.ids[0], winRate: wr(b), pickRate: b.pick_rate })),
    starters: (d.starter_items ?? []).map(combo)
  }
}

/** 一套流派 → 界面 / 装备页用的统一视图 */
export function variantToView(
  v: BuildVariant,
  source: BuildSource,
  singles: VariantInput['singles'] = []
): AramBuildView {
  const single = new Map(singles.map((i) => [i.id, i]))
  const cell = (id: number): BuildItem => {
    const s = single.get(id)
    return { id, winRate: s?.winRate ?? null, pickRate: s?.pickRate ?? null }
  }
  const shoes: BuildItem[] = v.shoes.map((s) => ({
    id: s.id,
    winRate: s.winRate,
    pickRate: s.pickRate
  }))
  return {
    source,
    starter: v.starter
      ? v.starter.ids.map((id, i) =>
          i === 0
            ? { id, winRate: v.starter!.winRate, pickRate: v.starter!.pickRate }
            : { id, winRate: null, pickRate: null }
        )
      : [],
    shoes: shoes[0] ?? null,
    shoesAlt: shoes.slice(1, 3),
    core: v.core.ids.slice(0, 3).map(cell),
    coreStats: { winRate: v.core.winRate, pickRate: v.core.pickRate },
    late: v.late.map((l) => ({ id: l.id, winRate: l.winRate, pickRate: l.pickRate })),
    combos: [
      ...v.altCores.map((c) => ({ ...c, tag: '同流派核心' })),
      ...v.fulls.map((c) => ({ ...c, tag: '完整六神' }))
    ],
    variant: { key: v.key, label: v.label, kind: v.kind, popularity: v.popularity }
  }
}

/** 某个来源的多套出装视图；没有核心数据时退回原来的单套视图（不带流派） */
export function buildVariantViews(
  source: BuildSource,
  raw: TencentBuildLike | OpggBuildLike | null | undefined,
  opts: {
    tagsOf: TagsOf
    isBoots?: (id: number) => boolean
    isFinished?: (id: number) => boolean
    max?: number
  }
): AramBuildView[] {
  if (!raw) return []
  const input =
    source === 'tencent'
      ? tencentVariantInput(raw as TencentBuildLike)
      : opggVariantInput(raw as OpggBuildLike)
  const variants = input
    ? buildVariants(input, {
        tagsOf: opts.tagsOf,
        isBoots: opts.isBoots,
        isFinished: opts.isFinished,
        max: opts.max
      })
    : []
  if (variants.length) return variants.map((v) => variantToView(v, source, input!.singles))
  const single =
    source === 'tencent'
      ? fromTencentBuild(raw as TencentBuildLike, { isBoots: opts.isBoots })
      : fromOpggBuild(raw as OpggBuildLike)
  return single ? [single] : []
}

/** 写入客户端装备页的分组 */
export function buildItemGroups(
  view: AramBuildView,
  pct = (v: number) => `${(v * 100).toFixed(1)}%`
) {
  const groups: { title: string; items: number[] }[] = []
  if (view.starter.length) groups.push({ title: '出门装', items: view.starter.map((i) => i.id) })
  if (view.shoes) {
    groups.push({ title: '鞋（可换）', items: [view.shoes, ...view.shoesAlt].map((i) => i.id) })
  }
  if (view.core.length) {
    groups.push({
      title: view.coreStats ? `核心三件 · 胜率 ${pct(view.coreStats.winRate)}` : '核心三件',
      items: view.core.map((i) => i.id)
    })
  }
  if (view.late.length)
    groups.push({ title: '后期可选（按胜率）', items: view.late.map((i) => i.id) })
  for (const c of view.combos.slice(0, 3)) {
    groups.push({ title: `${c.tag} · 胜率 ${pct(c.winRate)}`, items: c.ids })
  }
  return groups
}

/** 胜率颜色：≥53% 好、<48% 差 */
export const winRateClass = (v: number | null | undefined) =>
  v == null ? '' : v >= 0.53 ? 'good' : v < 0.48 ? 'bad' : 'mid'

/** 掌盟英雄排名 → T1–T5（按名次五等分） */
export function tierOfRank(rank: number, total: number): number {
  if (!total || rank <= 0) return 0
  return Math.min(5, Math.max(1, Math.ceil((rank / total) * 5)))
}

export type AugmentRarity = 'kPrismatic' | 'kGold' | 'kSilver'

export const AUGMENT_RARITY_TABS: { key: AugmentRarity; label: string }[] = [
  { key: 'kPrismatic', label: '棱彩' },
  { key: 'kGold', label: '黄金' },
  { key: 'kSilver', label: '白银' }
]

/** 1.6.45 海克斯推荐的一行（国服掌盟） */
export interface AugmentRecRow {
  id: number
  /** 0=S 1=A 2=B 3=C 4=D，5=未评级 */
  tier: number
  tierLetter: string
  /** 选取率 0..1 */
  pickRate: number
  rarity: AugmentRarity
  /** 1.6.57：掌盟版本数据（只在主界面显示，小窗不带） */
  winRate?: number
  lift?: number
  games?: number
}

export interface AugmentRecGroup {
  rarity: AugmentRarity
  label: string
  rows: AugmentRecRow[]
}

const isRarity = (r: unknown): r is AugmentRarity =>
  r === 'kPrismatic' || r === 'kGold' || r === 'kSilver'

/**
 * 1.6.45：掌盟海克斯排行 → 棱彩 / 黄金 / 白银 三组（总是三组，可能为空）。
 * 组内 S→C，同级按选取率从高到低，再按原顺序。品质优先用接口给的，没有再用游戏数据。
 */
export function augmentRecGroups(
  augs: readonly {
    id: number
    tier: number
    pickRate?: number | null
    rarity?: string | null
    winRate?: number
    lift?: number
    games?: number
  }[],
  rarityOf: (id: number) => string | null | undefined = () => null
): AugmentRecGroup[] {
  const groups = AUGMENT_RARITY_TABS.map((t) => ({
    rarity: t.key,
    label: t.label,
    rows: [] as (AugmentRecRow & { i: number })[]
  }))
  augs.forEach((a, i) => {
    const r = isRarity(a.rarity) ? a.rarity : rarityOf(a.id)
    if (!isRarity(r)) return
    const g = groups.find((x) => x.rarity === r)!
    if (g.rows.some((x) => x.id === a.id)) return
    g.rows.push({
      id: a.id,
      tier: a.tier,
      tierLetter: AUGMENT_TIER_LETTER[a.tier] ?? '?',
      pickRate: a.pickRate ?? 0,
      rarity: r,
      ...(a.winRate !== undefined ? { winRate: a.winRate, lift: a.lift, games: a.games } : {}),
      i
    })
  })
  return groups.map((g) => ({
    ...g,
    rows: g.rows
      .sort((x, y) => x.tier - y.tier || y.pickRate - x.pickRate || x.i - y.i)
      .map(({ i: _i, ...row }) => row)
  }))
}

export const AUGMENT_TIER_LETTER = ['S', 'A', 'B', 'C', 'D']

/** 去掉强化描述里的 HTML，留给悬停提示（纯文本） */
export function augmentPlainText(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

// ===== 1.6.38 推荐海克斯（选人页卡片 / 对局置顶小窗）=====

export interface AugmentPick {
  id: number
  name: string
  /** 已解析好的图片地址（可直接给 <img>）；没有为 null */
  icon: string | null
  rarity: AugmentRarity
  tier: number
  tierLetter: string
  /** 简短理由，例如「S 级 · 同品质第 1 · 选取率 12.3%」 */
  reason: string
}

export interface AugmentPickGroup {
  rarity: AugmentRarity
  label: string
  items: AugmentPick[]
}

/** 置顶小窗里的大乱斗海克斯快照（主窗口写入，小窗只读） */
export interface AramOverlayAugments {
  championId: number
  championName: string
  championIcon: string | null
  /** 1.6.45 起只有国服掌盟 */
  source: 'tencent' | null
  statDate: string | null
  groups: AugmentPickGroup[]
  /** 写入时间 */
  at: number
  gameId: number | null
}

/**
 * 对局置顶小窗：每个品质取前 perRarity 个（与出装页「海克斯推荐」同一份排序），棱彩 → 黄金 → 白银；
 * 理由 = 等级 + 同品质名次 + 选取率
 */
export function pickAugmentsByTier(
  groups: readonly AugmentRecGroup[],
  opts: {
    nameOf: (id: number) => string
    iconOf?: (id: number) => string | null
    perRarity?: number
  }
): AugmentPickGroup[] {
  const per = opts.perRarity ?? 4
  return groups
    .filter((g) => g.rows.length)
    .map((g) => ({
      rarity: g.rarity,
      label: g.label,
      items: g.rows.slice(0, per).map((a, i) => {
        const parts = [`${a.tierLetter} 级`, `同品质第 ${i + 1}`]
        if (a.pickRate > 0) parts.push(`选取率 ${(a.pickRate * 100).toFixed(1)}%`)
        return {
          id: a.id,
          name: opts.nameOf(a.id),
          icon: opts.iconOf?.(a.id) ?? null,
          rarity: g.rarity,
          tier: a.tier,
          tierLetter: a.tierLetter,
          reason: parts.join(' · ')
        }
      })
    }))
}
