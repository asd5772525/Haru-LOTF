/**
 * 1.6.42：把高分段统计阵容（掌盟 / MetaTFT）整理成和腾讯攻略一样的 TftLineup，
 * 再补上小窗 B 需要的节奏节点、主C 毕业装、站位、提示。
 * - 节奏：按最终等级分布（level_data）选标准模板；关键棋子三星占比高时用「追三」模板；
 * - 站位：每个棋子取站位得分最高的格子（掌盟 y=4 是前排 → 腾讯坐标第 1 行）；
 * - 过渡：站位接口里按人口（degree）给出的前中期常见阵容；
 * - 提示：匹配到腾讯攻略（同主C、棋子重合 ≥60%）就借用作者原文，否则按数据生成短句。
 * 强化符文（augment_data）一律丢弃，不出现在任何结构里。
 */
import { normalizeCharacterId } from './team-code'
import { type MetaLineup, type MetaStats, type MetaTier, zmDataWith } from './meta-lineups'
import type { TftChess, TftEquip, TftLineup, TftLineupHero, TftTrait } from './tencent-data'

// ---------------------------------------------------------------- 详情解析

export interface ZmUnitItem {
  key: string
  avgRank: number
  useRate: number
  games: number
}

export interface ZmDetail {
  statDate: string
  /** 最终等级分布 */
  levels: { level: number; games: number; avgRank: number; pct: number }[]
  /** 关键棋子星级占比（chessId） */
  stars: Record<string, { s1: number; s2: number; s3: number; avgRank: number; equipNum: number }>
  /** 棋子装备表现（chessId → 均名最好的几件） */
  unitItems: Record<string, ZmUnitItem[]>
}

const n = (v: unknown) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

/** tft_lineup_all_detail → 等级 / 星级 / 装备。augment_data 不读 */
export function parseZmDetail(raw: any): ZmDetail | null {
  const d = zmDataWith(raw, 'level_data')
  if (!d) return null
  const levels = (Array.isArray(d.level_data) ? d.level_data : [])
    .map((x: any) => ({
      level: n(x.degree),
      games: n(x.info?.use_num),
      avgRank: n(x.info?.avg_rank),
      pct: n(x.info?.use_num_percent)
    }))
    .filter((x: any) => x.level > 0)
    .sort((a: any, b: any) => a.level - b.level)
  const stars: ZmDetail['stars'] = {}
  for (const c of Array.isArray(d.key_champion_data) ? d.key_champion_data : []) {
    const i = c?.info ?? {}
    stars[String(c.chess_id)] = {
      s1: n(i['1_star_percent']),
      s2: n(i['2_star_percent']),
      s3: n(i['3_star_percent']),
      avgRank: n(i.avg_rank),
      equipNum: n(i.equip_num)
    }
  }
  const unitItems: ZmDetail['unitItems'] = {}
  for (const u of Array.isArray(d.key_champion_units_data) ? d.key_champion_units_data : []) {
    unitItems[String(u.chess_id)] = (Array.isArray(u.equip_list) ? u.equip_list : [])
      .map((e: any) => ({
        key: String(e.equip_id ?? ''),
        avgRank: n(e.avg_rank),
        useRate: n(e.use_rate),
        games: n(e.use_num)
      }))
      .filter((e: ZmUnitItem) => e.key)
  }
  const date = String(d.dtstatdate ?? '')
  return {
    statDate: /^\d{8}$/.test(date) ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}` : date,
    levels,
    stars,
    unitItems
  }
}

export interface ZmPosition {
  /** 每个棋子得分最高的格子：x 1–7（左→右），y 1–4（1 后排，4 前排） */
  final: Record<string, { x: number; y: number }>
  /** 按人口的过渡阵容 */
  boards: { degree: number; units: string[]; useRate: number; winRate: number }[]
}

/** tft_lineup_position → 站位 + 过渡阵容（只留需要的，原始响应 300KB+） */
export function parseZmPosition(raw: any): ZmPosition | null {
  const d = zmDataWith(raw, 'final_pos_data')
  if (!d) return null
  const final: ZmPosition['final'] = {}
  for (const p of Array.isArray(d.final_pos_data) ? d.final_pos_data : []) {
    const x = n(p.x)
    const y = n(p.y)
    if (x >= 1 && x <= 7 && y >= 1 && y <= 4 && !final[String(p.chess_id)]) final[String(p.chess_id)] = { x, y }
  }
  // 没有 final_pos_data 时按 content_pos_data 每个棋子 score 最高的格子
  if (!Object.keys(final).length) {
    for (const c of Array.isArray(d.content_pos_data) ? d.content_pos_data : []) {
      const best = (Array.isArray(c.position_data) ? c.position_data : []).reduce(
        (a: any, b: any) => (!a || n(b.score) > n(a.score) ? b : a),
        null
      )
      if (best) final[String(c.chess_id)] = { x: n(best.position?.x), y: n(best.position?.y) }
    }
  }
  const boards = (Array.isArray(d.excessive_content_data) ? d.excessive_content_data : [])
    .map((b: any) => ({
      degree: n(b.degree),
      units: (Array.isArray(b.lineup) ? b.lineup : []).map(String),
      useRate: n(b.use_rate),
      winRate: n(b.win_rate)
    }))
    .filter((b: any) => b.degree > 0 && b.units.length)
    .sort((a: any, b: any) => a.degree - b.degree)
  return { final, boards }
}

/** 掌盟坐标 → 腾讯攻略的 "行,列"（第 1 行是前排） */
export const zmToLocation = (p: { x: number; y: number } | undefined) =>
  p && p.x >= 1 && p.x <= 7 && p.y >= 1 && p.y <= 4 ? `${5 - p.y},${p.x}` : ''

// ---------------------------------------------------------------- 节奏模板

export interface TempoStep {
  /** 回合，如 4-2 */
  at: string
  level: number | null
  title: string
  text: string
  stage: 'early' | 'mid' | 'final'
}

const step = (at: string, level: number | null, title: string, text: string, stage: TempoStep['stage']): TempoStep => ({
  at,
  level,
  title,
  text,
  stage
})

/**
 * 标准节奏模板（5 个节点）。
 * reroll：主C/关键棋子三星占比高时按费用定慢 D 等级（1 费 5 级、2 费 6 级、3 费 7 级）。
 */
export function tempoTemplate(finalLevel: number | null, reroll: { cost: number; name?: string } | null): TempoStep[] {
  if (reroll) {
    const who = reroll.name ? `${reroll.name}三星` : '三星'
    if (reroll.cost <= 1)
      return [
        step('2-1', 4, '升 4', '前期上质量拿连胜 / 连败，散件先合主C装备。', 'early'),
        step('2-5', 5, '升 5', '留 50 金，准备慢 D。', 'early'),
        step('3-1', 5, '5 级慢 D 追三', `超过 50 金的部分全部 D 掉，追${who}。`, 'mid'),
        step('3-5', 6, '升 6 补羁绊', '追到三星后升 6，补齐主羁绊。', 'mid'),
        step('4-2', 7, '升 7 稳血', '升 7 补 4 费前排，存钱准备上 8。', 'final')
      ]
    if (reroll.cost === 2)
      return [
        step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
        step('2-5', 5, '升 5', '控血存钱，留到 50 金。', 'early'),
        step('3-2', 6, '升 6 慢 D', `6 级 50 金以上慢 D，追${who}。`, 'mid'),
        step('4-1', 7, '升 7', '三星到手后升 7 补羁绊。', 'mid'),
        step('4-5', 8, '升 8 补 4 费', '存钱升 8，补 4 费前排 / 副C。', 'final')
      ]
    return [
      step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
      step('3-2', 6, '升 6', '稳血存钱，留好 3 费体系卡。', 'early'),
      step('4-1', 7, '7 级慢 D 追三', `7 级 50 金以上慢 D，追${who}。`, 'mid'),
      step('4-5', 8, '升 8', '三星到手后升 8，补 4 费。', 'final'),
      step('5-1', 9, '补强 / 升 9', '血量健康再考虑升 9 补 5 费。', 'final')
    ]
  }
  const L = finalLevel ?? 8
  if (L <= 7)
    return [
      step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
      step('3-2', 6, '升 6', '稳血存钱。', 'early'),
      step('4-1', 7, '升 7 大搜', '7 级 D 出主C和核心前排两星。', 'mid'),
      step('4-5', 8, '升 8', '稳住后存钱升 8。', 'final'),
      step('5-1', 8, '补强', '换高费棋子补强。', 'final')
    ]
  if (L === 8)
    return [
      step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
      step('3-2', 6, '升 6', '稳血存钱。', 'early'),
      step('4-1', 7, '升 7', '升 7 补羁绊，不 D 或小 D 稳血。', 'mid'),
      step('4-2', 8, '升 8 大搜', '升 8 搜主C和核心 4 费两星。', 'mid'),
      step('5-1', 8, '补强', '存钱补强，有余钱再考虑升 9。', 'final')
    ]
  if (L === 9)
    return [
      step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
      step('3-2', 6, '升 6', '稳血存钱。', 'early'),
      step('4-2', 8, '升 8', '4-1 升 7、4-2 升 8，搜核心 4 费。', 'mid'),
      step('5-1', 9, '升 9 大搜', '升 9 搜 5 费 / 补满羁绊。', 'final'),
      step('5-5', 9, '补 5 费', '把 5 费升两星或换高费前排。', 'final')
    ]
  return [
    step('2-1', 4, '升 4', '前期上质量，散件先合主C装备。', 'early'),
    step('3-2', 6, '升 6', '稳血存钱。', 'early'),
    step('4-2', 8, '升 8', '4-2 升 8 稳住。', 'mid'),
    step('5-1', 9, '升 9', '升 9 补 5 费。', 'final'),
    step('6-1', 10, '升 10', '存够钱升 10，补上限。', 'final')
  ]
}

/** 节奏一句话（写进 dTimeInfo），如「4-1 升 7 / 4-2 升 8 大搜」 */
export function tempoSummary(steps: TempoStep[]) {
  const key = steps.filter((s) => /升|D|追三/.test(s.title) && s.stage !== 'early').slice(0, 2)
  return key.map((s) => `${s.at} ${s.title}`).join(' / ')
}

/** 最终等级：等级分布里场次最多的 */
export function finalLevelOf(levels: ZmDetail['levels'] | undefined, fallback: number | null) {
  if (!levels?.length) return fallback
  return levels.reduce((a, b) => (b.games > a.games ? b : a)).level
}

/** 回合 "4-2" → 可比较的数字（1-1 = 101） */
export function roundValue(r: string): number {
  const m = /^(\d)-(\d)$/.exec((r || '').trim())
  return m ? Number(m[1]) * 100 + Number(m[2]) : 0
}

/** 当前回合处于哪个节点：最后一个 at ≤ 当前回合的下一个是「下一步」 */
export function currentNode(steps: TempoStep[], round: string) {
  const v = roundValue(round)
  let done = -1
  steps.forEach((s, i) => {
    if (roundValue(s.at) <= v) done = i
  })
  return { done, next: Math.min(done + 1, steps.length - 1), finished: done === steps.length - 1 }
}

/** 回合推进：1 阶段 4 回合（1-1…1-4），之后每阶段 7 回合 */
export function stepRound(round: string, dir: 1 | -1): string {
  const m = /^(\d)-(\d)$/.exec(round || '')
  let s = m ? Number(m[1]) : 1
  let r = m ? Number(m[2]) : 1
  const max = (st: number) => (st === 1 ? 4 : 7)
  r += dir
  if (r > max(s)) {
    s = Math.min(8, s + 1)
    r = 1
  } else if (r < 1) {
    if (s > 1) {
      s -= 1
      r = max(s)
    } else r = 1
  }
  return `${s}-${r}`
}

// ---------------------------------------------------------------- 名字

export interface MetaCtx {
  chess: TftChess[]
  traits: TftTrait[]
  equips: TftEquip[]
}

export function makeLookup(ctx: MetaCtx) {
  const byChessId = new Map(ctx.chess.map((c) => [c.chessId, c]))
  const byHeroId = new Map(ctx.chess.map((c) => [c.heroId, c]))
  const loose = new Map<string, TftChess>()
  for (const c of ctx.chess) {
    const k = normalizeCharacterId(c.heroId)
    if (k && !loose.has(k)) loose.set(k, c)
  }
  const traitById = new Map<string, TftTrait>()
  for (const t of ctx.traits) {
    if (t.id) traitById.set(t.id, t)
    if (t.traitKey) traitById.set(t.traitKey, t)
  }
  const equipByKey = new Map(ctx.equips.map((e) => [e.key, e]))
  /** 掌盟 chessId / MetaTFT heroId（DA_Vayne19、DA_19_Ahri）都认 */
  const chessOf = (id: string): TftChess | undefined =>
    byChessId.get(id) ?? byHeroId.get(id) ?? loose.get(normalizeCharacterId(fixHeroId(id)))
  return { chessOf, traitById, equipByKey }
}

/** 掌盟英雄排行里的 DA_19_Ahri → 棋子表的 DA_Ahri19 */
export function fixHeroId(id: string) {
  const m = /^DA_(\d+)_(.+)$/.exec(id)
  return m ? `DA_${m[2]}${m[1]}` : id
}

/** 只有 1 档的羁绊（独特羁绊）不写进名字 */
const isUniqueTrait = (t: TftTrait | undefined) =>
  !t || /UniqueTrait|Unique/i.test(t.traitKey) || t.levels.every((l) => l.count <= 1)

/** 按棋子数羁绊（MetaTFT 没给人数） */
export function countTraits(units: TftChess[], traitById: Map<string, TftTrait>) {
  const counts = new Map<TftTrait, number>()
  for (const c of units) {
    for (const id of new Set([...c.raceIds, ...c.jobIds])) {
      const t = traitById.get(id)
      if (t) counts.set(t, (counts.get(t) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([t, num]) => ({ t, num, active: t.levels.filter((l) => l.count <= num).pop()?.count ?? 0 }))
    .filter((x) => x.active >= 2 && !isUniqueTrait(x.t))
    .sort((a, b) => b.active - a.active || b.num - a.num)
}

/** 「4主宰3摇滚恶魔3海之歌·薇恩」：最多 3 个主羁绊（≥2 人）+ 主C */
export function metaLineupName(m: MetaLineup, lookup: ReturnType<typeof makeLookup>) {
  const carry = lookup.chessOf(m.carry)
  let parts: string[]
  if (m.traits.length) {
    parts = m.traits
      .filter((t) => t.num >= 2)
      .map((t) => ({ t: lookup.traitById.get(t.id), num: t.num }))
      .filter((x) => x.t && !isUniqueTrait(x.t))
      .slice(0, 3)
      .map((x) => `${x.num}${x.t!.name}`)
  } else {
    const units = m.units.map((u) => lookup.chessOf(u)).filter((c): c is TftChess => !!c)
    parts = countTraits(units, lookup.traitById)
      .slice(0, 3)
      .map((x) => `${x.active}${x.t.name}`)
  }
  const c = carry?.name ?? ''
  if (!parts.length) return c ? `${c}阵容` : '未命名阵容'
  return c ? `${parts.join('')}·${c}` : parts.join('')
}

// ---------------------------------------------------------------- 攻略匹配

/** 同主C、且高分段阵容的棋子 ≥60% 出现在攻略成型阵容里 */
export function matchGuide(carryHeroId: string, heroIds: string[], guides: TftLineup[], minOverlap = 0.6) {
  const key = (id: string) => normalizeCharacterId(id)
  const carry = key(carryHeroId)
  const mine = new Set(heroIds.map(key))
  let best: { guide: TftLineup; overlap: number } | null = null
  for (const g of guides) {
    const ids = new Set(g.heroes.map((h) => key(h.heroId)))
    if (!ids.has(carry)) continue
    const carries = new Set(
      [...g.coreHeroIds, ...g.heroes.filter((h) => h.equipment.length >= 2).map((h) => h.heroId)].map(key)
    )
    if (!carries.has(carry)) continue
    let hit = 0
    for (const id of mine) if (ids.has(id)) hit++
    const overlap = mine.size ? hit / mine.size : 0
    if (overlap >= minOverlap && (!best || overlap > best.overlap)) best = { guide: g, overlap }
  }
  return best
}

// ---------------------------------------------------------------- 整理成 TftLineup

export interface MetaExtra {
  source: 'zm' | 'metatft'
  sourceLabel: string
  tierLabel: string
  tier: MetaTier
  rank: number
  score: number
  stats: MetaStats
  trend: MetaLineup['trend']
  trendDelta: number | null
  statDate: string
  period: string
  variants: number
  carryHeroId: string
  /** 主C 毕业装（englishName） */
  bis: string[]
  /** 均名更好的替代装备 */
  altItems: { key: string; avgRank: number; useRate: number }[]
  levels: ZmDetail['levels']
  steps: TempoStep[]
  /** 详情（等级 / 站位）是否已加载 */
  detailed: boolean
  /** 借用了哪篇攻略的文字 */
  guide?: { id: string; author: string; name: string }
  key: string
}

export type MetaTftLineup = TftLineup & { meta: MetaExtra }

export function isMetaLineup(l: TftLineup): l is MetaTftLineup {
  return !!(l as MetaTftLineup).meta
}

export interface BuildMetaOpts {
  sourceLabel: string
  tierLabel: string
  statDate: string
  period: string
  season: string
  detail?: ZmDetail | null
  position?: ZmPosition | null
  guides?: TftLineup[]
}

const pct = (x: number) => `${Math.round(x * 100)}%`

/** 高分段统计 → TftLineup（+ meta 扩展） */
export function buildMetaTftLineup(m: MetaLineup, ctx: MetaCtx, opts: BuildMetaOpts): MetaTftLineup | null {
  const lookup = makeLookup(ctx)
  const units = m.units.map((u) => ({ raw: u, c: lookup.chessOf(u) }))
  // 棋子表里找不到（新赛季 / 数据不一致）：整套丢掉
  if (units.some((u) => !u.c)) return null
  const carry = lookup.chessOf(m.carry)
  if (!carry) return null
  const assist = m.assist ? lookup.chessOf(m.assist) : undefined
  const detail = opts.detail ?? null
  const position = opts.position ?? null
  const idOf = (c: TftChess) => (m.source === 'zm' ? c.chessId : c.heroId)

  // 星级：关键棋子按占比最高的星级；其余 4 费及以下默认 2 星，5 费 1 星
  const starOf = (c: TftChess) => {
    const s = detail?.stars[idOf(c)]
    if (s) return s.s3 >= Math.max(s.s1, s.s2) ? 3 : s.s2 >= s.s1 ? 2 : 1
    return c.cost >= 5 ? 1 : 2
  }
  const reroll = (() => {
    if (!detail) {
      const lv = /lvl\s*(\d+)/i.exec(m.levelling ?? '')
      if (lv && Number(lv[1]) <= 7) return { cost: Math.max(1, Number(lv[1]) - 4), name: carry.name }
      return null
    }
    const three = units
      .map((u) => ({ c: u.c!, s: detail.stars[idOf(u.c!)] }))
      .filter((x) => x.s && x.s.s3 >= 0.3)
      .sort((a, b) => a.c.cost - b.c.cost)
    return three.length ? { cost: three[0].c.cost, name: three[0].c.name } : null
  })()

  const bis = m.carryItems.filter((k) => lookup.equipByKey.has(k))
  const altItems = (detail?.unitItems[idOf(carry)] ?? [])
    .filter((x) => x.useRate >= 0.08 && !bis.includes(x.key) && lookup.equipByKey.has(x.key))
    .sort((a, b) => a.avgRank - b.avgRank)
    .slice(0, 3)
    .map(({ key, avgRank, useRate }) => ({ key, avgRank, useRate }))

  const heroes: TftLineupHero[] = units.map(({ c }) => {
    const id = idOf(c!)
    const equipment =
      c === carry ? bis : assist && c === assist ? m.assistItems.filter((k) => lookup.equipByKey.has(k)) : []
    return {
      heroId: c!.heroId,
      equipment,
      star: starOf(c!),
      location: zmToLocation(position?.final[id])
    }
  })
  const coreHeroIds = heroes.filter((h) => h.star >= 3).map((h) => h.heroId)

  const finalLevel = finalLevelOf(detail?.levels, Math.min(10, Math.max(6, units.length)))
  const steps = tempoTemplate(finalLevel, reroll)
  const summary = tempoSummary(steps)

  // 过渡：人口 4（没有就最小的）= 前期；人口 6/7 = 中期
  const boardHeroes = (b?: ZmPosition['boards'][number]) =>
    (b?.units ?? [])
      .map((u) => lookup.chessOf(u))
      .filter((c): c is TftChess => !!c)
      .map((c) => ({ heroId: c.heroId, equipment: [], star: 1, location: '' }))
  const boards = position?.boards ?? []
  const early = boards.find((b) => b.degree === 4) ?? boards.find((b) => b.degree >= 3 && b.degree <= 5)
  const mid = [...boards].reverse().find((b) => b.degree >= 6 && b.degree <= 7 && b.degree < (finalLevel ?? 9))

  const name = metaLineupName(m, lookup)
  const heroIds = heroes.map((h) => h.heroId)
  const guideMatch = opts.guides?.length ? matchGuide(carry.heroId, heroIds, opts.guides) : null
  const guide = guideMatch?.guide

  // 数据生成的短提示（攻略匹配到时用作者原文）
  const itemNames = (keys: string[]) => keys.map((k) => lookup.equipByKey.get(k)?.name ?? k).join('、')
  const carryStar = detail?.stars[idOf(carry)]
  const carryTip =
    `${carry.name}（${carry.cost} 费）主C` +
    (carryStar ? `，${carryStar.s3 >= 0.3 ? '三星' : '两星'}占 ${pct(Math.max(carryStar.s2, carryStar.s3))}` : '') +
    (bis.length ? `；毕业装 ${itemNames(bis)}` : '')
  const altTip = altItems.length
    ? `均名更好的替代：${altItems.map((a) => `${lookup.equipByKey.get(a.key)?.name ?? a.key}（均名 ${a.avgRank.toFixed(2)}）`).join('、')}`
    : ''
  const lv = detail?.levels ?? []
  const lvTop = lv.length ? lv.reduce((a, b) => (b.games > a.games ? b : a)) : null
  const lvUp = lvTop ? lv.find((x) => x.level === lvTop.level + 1 && x.games >= 30) : null
  const levelTip = lvTop
    ? `${pct(lvTop.pct)} 对局 ${lvTop.level} 级成型（均名 ${lvTop.avgRank.toFixed(1)}）` +
      (lvUp ? `；能上 ${lvUp.level} 级时均名 ${lvUp.avgRank.toFixed(1)}` : '') +
      `。节奏：${summary}`
    : `节奏：${summary}`
  const front = heroes.filter((h) => h.location.startsWith('1,')).map((h) => lookup.chessOf(h.heroId)?.name)
  const back = heroes
    .filter((h) => h.location.startsWith('4,'))
    .map((h) => {
      const col = Number(h.location.split(',')[1])
      const nm = lookup.chessOf(h.heroId)?.name
      return col === 1 ? `${nm}（左角）` : col === 7 ? `${nm}（右角）` : nm
    })
  const posTip =
    front.length || back.length
      ? `前排：${front.join('、') || '-'}；后排：${back.join('、') || '-'}（高分段最常用格子）`
      : ''
  const statDate = detail?.statDate || opts.statDate
  const lineup: MetaTftLineup = {
    id: `meta:${m.key}`,
    name,
    quality: m.tier,
    season: opts.season,
    version: opts.period,
    updatedAt: statDate ? `${statDate} 00:00:00` : '',
    needLevel: finalLevel,
    heroes,
    coreHeroIds,
    equipmentInfo: guide?.equipmentInfo || [carryTip, altTip].filter(Boolean).join('。'),
    hexInfo: '',
    earlyRound: steps[0]?.at ?? '',
    midRound: steps.find((s) => s.stage === 'mid')?.at ?? '',
    author: opts.sourceLabel,
    earlyHeroes: boardHeroes(early),
    midHeroes: boardHeroes(mid),
    needLevelEarly: early?.degree ?? null,
    needLevelMid: mid?.degree ?? null,
    earlyInfo: guide?.earlyInfo || levelTip,
    dTimeInfo: guide?.dTimeInfo ? `${summary}。${guide.dTimeInfo}` : summary,
    locationInfo: guide?.locationInfo || posTip,
    hexRecommend: [],
    hexReplace: [],
    ...(guide?.videoUrl ? { videoUrl: guide.videoUrl } : {}),
    meta: {
      source: m.source,
      sourceLabel: opts.sourceLabel,
      tierLabel: opts.tierLabel,
      tier: m.tier,
      rank: m.rank,
      score: m.score,
      stats: m.stats,
      trend: m.trend,
      trendDelta: m.trendDelta,
      statDate,
      period: opts.period,
      variants: m.variants,
      carryHeroId: carry.heroId,
      bis,
      altItems,
      levels: lv,
      steps,
      detailed: !!(detail || position),
      ...(guide ? { guide: { id: guide.id, author: guide.author, name: guide.name } } : {}),
      key: m.key
    }
  }
  return lineup
}

// ---------------------------------------------------------------- 攻略的节奏节点（小窗用）

/** 腾讯攻略：按成型等级套模板，节点文字换成作者原文（前期 → early_info，D 牌节点 → d_time） */
export function guideTempoSteps(l: TftLineup): TempoStep[] {
  const reroll = /追三|慢\s*[Dd]|三星/.test(l.dTimeInfo ?? '') && (l.needLevel ?? 9) <= 7
  const cost = reroll ? Math.max(1, (l.needLevel ?? 7) - 5) : 0
  const steps = tempoTemplate(l.needLevel, reroll ? { cost } : null)
  const first = (s: string) => (s || '').split(/[。；;\n]/).map((x) => x.trim()).filter(Boolean)[0] ?? ''
  const out = steps.map((s) => ({ ...s }))
  const early = first(l.earlyInfo)
  if (early) out[0].text = early
  if (l.earlyRound && /^\d-\d$/.test(l.earlyRound)) out[0].at = l.earlyRound
  const dIdx = out.findIndex((s) => /大搜|追三|D/.test(s.title))
  const d = first(l.dTimeInfo)
  if (d && dIdx >= 0) out[dIdx].text = d
  return out.sort((a, b) => roundValue(a.at) - roundValue(b.at))
}

export function tempoStepsOf(l: TftLineup): TempoStep[] {
  return isMetaLineup(l) ? l.meta.steps : guideTempoSteps(l)
}
