import { type TempoStep, isMetaLineup, tempoStepsOf } from './meta-normalize'
import { normalizeCharacterId } from './team-code'
import {
  type ItemMatch,
  type TftChess,
  type TftEquip,
  type TftLineup,
  qualityRank,
  scoreLineupsByItems,
  scoreLineupsByOwned
} from './tencent-data'

/**
 * 阵容的衍生信息：综合推荐（棋子 + 装备）、转型路线、节奏卡、主C 判断。
 * 只用腾讯阵容库里已有的数据和用户手动点选的内容，不读取游戏画面或内存，不含胜率。
 */

// ---------------------------------------------------------------- 综合推荐

export interface CombinedPicks {
  /** 手上已有的英雄 heroId */
  owned: string[]
  /** 已有的成装 / 纹章 / 光明 / 神器 id */
  items: string[]
  /** 散件能合成的成装 id（权重减半） */
  crafted?: string[]
}

export interface CombinedWeights {
  /** 每命中一个英雄（已按阶段加权）的分值 */
  champion: number
  /** 每命中一件装备的分值（装备可以给别的英雄，比英雄灵活，所以略低） */
  item: number
}

export const DEFAULT_COMBINED_WEIGHTS: CombinedWeights = { champion: 1, item: 0.8 }

export interface CombinedResult {
  lineup: TftLineup
  score: number
  championScore: number
  itemScore: number
  /** 命中的英雄（阵容里的 heroId 写法） */
  matchedHeroes: string[]
  /** 英雄最贴近的阶段 */
  stage: 'early' | 'mid' | 'final'
  itemMatches: ItemMatch[]
}

/**
 * 综合推荐：英雄重合分（scoreLineupsByOwned）与装备契合分（scoreLineupsByItems）加权相加。
 * 只命中一边的阵容也会出现，但两边都命中的自然排在前面。
 */
export function scoreLineupsCombined(
  lineups: TftLineup[],
  picks: CombinedPicks,
  equips: TftEquip[],
  chess: TftChess[],
  weights: CombinedWeights = DEFAULT_COMBINED_WEIGHTS
): CombinedResult[] {
  const byId = new Map<string, CombinedResult>()
  const get = (l: TftLineup) => {
    let r = byId.get(l.id)
    if (!r) {
      r = {
        lineup: l,
        score: 0,
        championScore: 0,
        itemScore: 0,
        matchedHeroes: [],
        stage: 'final',
        itemMatches: []
      }
      byId.set(l.id, r)
    }
    return r
  }

  if (picks.owned.length) {
    for (const s of scoreLineupsByOwned(lineups, picks.owned)) {
      const r = get(s.lineup)
      r.championScore = s.score
      r.matchedHeroes = s.matched
      r.stage = s.stage
    }
  }

  if (picks.items.length || picks.crafted?.length) {
    for (const s of scoreLineupsByItems(lineups, picks.items, equips, chess, picks.crafted ?? [])) {
      const r = get(s.lineup)
      r.itemScore = s.score
      r.itemMatches = s.matches
    }
  }

  const round = (n: number) => Math.round(n * 100) / 100
  return [...byId.values()]
    .map((r) => ({
      ...r,
      score: round(r.championScore * weights.champion + r.itemScore * weights.item)
    }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        // 同分时两边都命中的优先
        Number(b.championScore > 0 && b.itemScore > 0) -
          Number(a.championScore > 0 && a.itemScore > 0) ||
        qualityRank(a.lineup.quality) - qualityRank(b.lineup.quality)
    )
}

// ---------------------------------------------------------------- 转型路线

export interface TransitionRoute {
  lineup: TftLineup
  /** 共用的英雄（按当前阵容的顺序，当前阵容里的 heroId 写法） */
  shared: string[]
}

/** 成型阵容共用至少 minShared 个英雄的其它阵容，按共用数量排序 */
export function transitionRoutes(
  lineup: TftLineup,
  lineups: TftLineup[],
  minShared = 4
): TransitionRoute[] {
  const mine: string[] = []
  const seen = new Set<string>()
  for (const h of lineup.heroes) {
    const n = normalizeCharacterId(h.heroId)
    if (seen.has(n)) continue
    seen.add(n)
    mine.push(h.heroId)
  }
  return lineups
    .filter((l) => l.id !== lineup.id && l.name !== lineup.name)
    .map((l) => {
      const ids = new Set(l.heroes.map((h) => normalizeCharacterId(h.heroId)))
      return { lineup: l, shared: mine.filter((id) => ids.has(normalizeCharacterId(id))) }
    })
    .filter((r) => r.shared.length >= minShared)
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        qualityRank(a.lineup.quality) - qualityRank(b.lineup.quality)
    )
}

// ---------------------------------------------------------------- 节奏卡

export interface TempoCard {
  /** 主标签，如「速 8」「慢 D」「9 五」 */
  label: string
  /** text：从阵容作者写的 D 牌节奏文字里提取；level：文字里没有，按成型等级推断 */
  source: 'text' | 'level' | 'none'
  /** 其它关键词，如「上 9」「连败」 */
  tags: string[]
  /** 前期 → 过渡 → 成型的人口 */
  levels: { stage: string; level: number | null; round: string }[]
  /** 腾讯原文 */
  text: string
}

const TEMPO_RULES: { re: RegExp; label: (m: RegExpMatchArray) => string }[] = [
  { re: /九五|9\s*五|上\s*9.{0,6}95|95/, label: () => '9 五' },
  { re: /慢\s*[Dd]|卡.{0,4}(利息|50)|追.{0,6}三星/, label: () => '慢 D' },
  {
    re: /速\s*(?:度)?\s*(?:上|升)?\s*([6-9七八九])\s*(?:级|人口)?/,
    label: (m) => `速 ${toNum(m[1])}`
  },
  { re: /(?:一口气|直接)\s*上\s*[9九]/, label: () => '速 9' },
  {
    re: /([2-5]-[1-7])\s*(?:左右)?\s*(?:升|拉|上)\s*([7-9])/,
    label: (m) => `${m[1]} 上 ${m[2]}`
  },
  {
    re: /([4-9四五六七八九])\s*(?:级|人口)\s*(?:大|小)?\s*[Dd搜抽]/,
    label: (m) => `${toNum(m[1])} 级 D`
  },
  { re: /all\s*in|大\s*[Dd]|抽干|梭哈/i, label: () => '大 D' }
]

const TEMPO_TAGS: { re: RegExp; tag: string }[] = [
  { re: /上\s*(?:9|九)|9\s*人口|九人口|升\s*9/, tag: '上 9' },
  { re: /上\s*(?:10|十)|10\s*级/, tag: '上 10' },
  { re: /连败|划水/, tag: '连败运营' },
  { re: /连胜/, tag: '连胜' },
  { re: /存(?:钱|经济)|利息/, tag: '存经济' },
  { re: /三星|追三/, tag: '追三星' }
]

const CN_NUM: Record<string, string> = { 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9' }
const toNum = (s: string) => CN_NUM[s] ?? s

/** 文字里没有明确节奏时，按成型等级推断 */
export function tempoLabelFromLevel(level: number | null): string {
  if (!level) return ''
  if (level <= 6) return '低费追三'
  if (level === 7) return '7 级 D'
  if (level === 8) return '速 8'
  if (level === 9) return '上 9 成型'
  return `上 ${level}`
}

export function tempoCard(lineup: TftLineup): TempoCard {
  const text = (lineup.dTimeInfo ?? '').trim()
  let label = ''
  for (const rule of TEMPO_RULES) {
    const m = text.match(rule.re)
    if (m) {
      label = rule.label(m)
      break
    }
  }
  const source: TempoCard['source'] = label ? 'text' : lineup.needLevel ? 'level' : 'none'
  if (!label) label = tempoLabelFromLevel(lineup.needLevel)
  const tags = TEMPO_TAGS.filter((t) => t.re.test(text))
    .map((t) => t.tag)
    .filter((t) => !label.includes(t) && !(label === '9 五' && t === '上 9'))
  return {
    label,
    source,
    tags,
    levels: [
      { stage: '前期', level: lineup.needLevelEarly ?? null, round: lineup.earlyRound ?? '' },
      { stage: '过渡', level: lineup.needLevelMid ?? null, round: lineup.midRound ?? '' },
      { stage: '成型', level: lineup.needLevel ?? null, round: '' }
    ].filter((x) => x.level || x.round),
    text
  }
}

// ---------------------------------------------------------------- 主C

/** 主C / 核心棋子：腾讯标为三星核心，或推荐带满 3 件装备 */
export function carryHeroIds(lineup: TftLineup): Set<string> {
  const set = new Set(lineup.coreHeroIds)
  for (const h of lineup.heroes) if (h.equipment.length >= 3) set.add(h.heroId)
  return set
}

// ---------------------------------------------------------------- 置顶小窗

export interface OverlayItem {
  name: string
  image: string
  /** 1.6.42：装备英文名和合成公式（散件 englishName），小窗「散件 → 装备」用 */
  key?: string
  formula?: string[]
}

export interface OverlayLineupHero {
  heroId: string
  name: string
  image: string
  cost: number
  carry: boolean
  items: OverlayItem[]
  /** 1.6.42：推荐星级 */
  star?: number
}

export interface OverlayComponent {
  key: string
  name: string
  image: string
}

export interface OverlayStage {
  /** 前期 / 中期 / 成型 */
  label: string
  level: number | null
  /** 阶段对应的回合说明，如 3-2 */
  round: string
  heroes: Omit<OverlayLineupHero, 'items'>[]
}

export interface OverlayLineup {
  name: string
  quality: string
  tempo: string
  heroes: OverlayLineupHero[]
  savedAt: number
  /** 展开模式：前期 → 中期 → 成型 的过渡阵容（没有数据时为空） */
  stages?: OverlayStage[]
  /** 展开模式：运营思路 / D 牌节奏 / 装备 / 站位 等文字 */
  tips?: { label: string; text: string }[]
  /** 我的阵容（如公众号一图）：展开时显示的图片 */
  images?: string[]
  /** 阵容码（使用小窗时自动复制，小窗里也能再复制） */
  code?: string
  /** 自动复制阵容码的时间，小窗据此显示几秒「去导入」提示 */
  copiedAt?: number
  /** 快捷键切换阵容的列表里属于哪一类：收藏 / 我的阵容 */
  cycleKind?: 'fav' | 'mine'
  /** 用快捷键切过来的时间，小窗据此显示阵容名提示 */
  cycledAt?: number
  /** 1.6.42 小窗 B：5 个节奏节点 */
  steps?: TempoStep[]
  /** 1.6.42：9 个基础散件（不含金锅锅），「散件 → 装备」用 */
  components?: OverlayComponent[]
  /** 1.6.42：数据来源一行（掌盟大师以上 · 统计日期 / 攻略作者 · 更新日期） */
  source?: string
}

/** 生成小窗用的快照（名字、图片都存下来，小窗不再请求阵容数据） */
export function buildOverlayLineup(
  lineup: TftLineup,
  chessById: Map<string, TftChess>,
  equipByKey: Map<string, TftEquip>,
  now = Date.now()
): OverlayLineup {
  const carry = carryHeroIds(lineup)
  const looseChess = new Map(
    [...chessById.values()].map((c) => [normalizeCharacterId(c.heroId), c])
  )
  const seen = new Set<string>()
  const heroes: OverlayLineupHero[] = []
  for (const h of lineup.heroes) {
    if (seen.has(h.heroId)) continue
    seen.add(h.heroId)
    const c = chessById.get(h.heroId) ?? looseChess.get(normalizeCharacterId(h.heroId))
    heroes.push({
      heroId: h.heroId,
      name: c?.name ?? h.heroId,
      image: c?.image ?? '',
      cost: c?.cost ?? 0,
      carry: carry.has(h.heroId),
      star: h.star || 1,
      items: h.equipment.map((k) => {
        const e = equipByKey.get(k)
        return { name: e?.name ?? k, image: e?.image ?? '', key: e?.key ?? k, formula: e?.formula ?? [] }
      })
    })
  }
  // 主C 排前面（散件优先给主C）；高分段阵容的主C 一定排第一
  const mainCarry = isMetaLineup(lineup) ? lineup.meta.carryHeroId : null
  heroes.sort(
    (a, b) =>
      Number(b.heroId === mainCarry) - Number(a.heroId === mainCarry) ||
      Number(b.carry) - Number(a.carry) ||
      b.items.length - a.items.length ||
      a.cost - b.cost
  )
  const tempo = tempoCard(lineup)

  const stageHeroes = (list: { heroId: string }[] | undefined) => {
    const out: Omit<OverlayLineupHero, 'items'>[] = []
    const seenIds = new Set<string>()
    for (const h of list ?? []) {
      if (seenIds.has(h.heroId)) continue
      seenIds.add(h.heroId)
      const c = chessById.get(h.heroId) ?? looseChess.get(normalizeCharacterId(h.heroId))
      out.push({
        heroId: h.heroId,
        name: c?.name ?? h.heroId,
        image: c?.image ?? '',
        cost: c?.cost ?? 0,
        carry: carry.has(h.heroId)
      })
    }
    return out.sort((a, b) => a.cost - b.cost)
  }

  const stages: OverlayStage[] = [
    {
      label: '前期',
      level: lineup.needLevelEarly ?? null,
      round: lineup.earlyRound ?? '',
      heroes: stageHeroes(lineup.earlyHeroes)
    },
    {
      label: '中期',
      level: lineup.needLevelMid ?? null,
      round: lineup.midRound ?? '',
      heroes: stageHeroes(lineup.midHeroes)
    },
    {
      label: '成型',
      level: lineup.needLevel ?? null,
      round: '',
      heroes: stageHeroes(lineup.heroes)
    }
  ].filter((st) => st.heroes.length)

  const meta = isMetaLineup(lineup) ? lineup.meta : null
  const tips = (
    meta && !meta.guide
      ? [
          { label: '主C', text: lineup.equipmentInfo },
          { label: '成型', text: lineup.earlyInfo },
          { label: '站位', text: lineup.locationInfo },
          { label: '节奏', text: lineup.dTimeInfo }
        ]
      : [
          { label: '运营', text: lineup.earlyInfo },
          { label: 'D 牌', text: lineup.dTimeInfo },
          { label: '装备', text: lineup.equipmentInfo },
          { label: '站位', text: lineup.locationInfo }
        ]
  )
    .map((t) => ({ label: t.label, text: (t.text ?? '').replace(/\s+/g, ' ').trim() }))
    .filter((t) => t.text)

  const components: OverlayComponent[] = [...equipByKey.values()]
    .filter((e) => e.type === '1' && e.key && !/FryingPan/i.test(e.key))
    .slice(0, 9)
    .map((e) => ({ key: e.key, name: e.name, image: e.image }))

  const source = meta
    ? `${meta.sourceLabel} · 统计 ${meta.statDate}${meta.guide ? ` · 提示借用 ${meta.guide.author}` : ''}`
    : [lineup.author, (lineup.updatedAt ?? '').slice(0, 10)].filter(Boolean).join(' · ')

  return {
    name: lineup.name,
    quality: lineup.quality,
    tempo: tempo.label,
    heroes,
    savedAt: now,
    stages: stages.length > 1 ? stages : [],
    tips,
    steps: tempoStepsOf(lineup),
    ...(components.length ? { components } : {}),
    ...(source ? { source } : {})
  }
}

// ---------------------------------------------------------------- 羁绊

export interface LineupTrait {
  id: string
  name: string
  image: string
  count: number
  /** 达到的最高档位人数，0 表示未激活 */
  active: number
  /** 下一档需要的人数，满档为 null */
  next: number | null
}

/** 按成型阵容的英雄（去重）统计羁绊；已激活的排前面 */
export function lineupTraits(
  lineup: TftLineup,
  chessById: Map<string, TftChess>,
  traits: {
    id: string
    traitKey?: string
    name: string
    image: string
    levels: { count: number }[]
  }[]
): LineupTrait[] {
  const counts = new Map<string, number>()
  const seen = new Set<string>()
  for (const h of lineup.heroes) {
    if (seen.has(h.heroId)) continue
    seen.add(h.heroId)
    const c = chessById.get(h.heroId)
    if (!c) continue
    for (const t of new Set([...c.raceIds, ...c.jobIds])) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  // 英雄的 raceIds / jobIds 有的是数字 id，有的是 characterid（如 DA_Amumu19_UniqueTrait），两种都认
  const byId = new Map<string, (typeof traits)[number]>()
  for (const t of traits) {
    if (t.id) byId.set(t.id, t)
    if (t.traitKey) byId.set(t.traitKey, t)
  }
  const result: LineupTrait[] = []
  for (const [id, count] of counts) {
    const t = byId.get(id)
    if (!t) continue
    const steps = t.levels
      .map((l) => l.count)
      .filter((n) => n > 0)
      .sort((a, b) => a - b)
    const active = steps.filter((n) => n <= count).pop() ?? 0
    const next = steps.find((n) => n > count) ?? null
    result.push({ id, name: t.name, image: t.image, count, active, next })
  }
  return result.sort(
    (a, b) =>
      Number(b.active > 0) - Number(a.active > 0) ||
      b.count - a.count ||
      a.name.localeCompare(b.name)
  )
}
