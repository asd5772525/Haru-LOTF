import { normalizeCharacterId } from './team-code'
import { tencentVideoUrl } from './lineup-freshness'

/**
 * 腾讯官方云顶资料库（lol.qq.com/tft 使用的 game.gtimg.cn 静态 JSON）的读取与整理
 * 这些文件允许跨域（Access-Control-Allow-Origin: *），渲染进程可以直接请求
 */

export const TENCENT_TFT_URLS = {
  chess: 'https://game.gtimg.cn/images/lol/act/img/tft/js/chess.js',
  race: 'https://game.gtimg.cn/images/lol/act/img/tft/js/race.js',
  job: 'https://game.gtimg.cn/images/lol/act/img/tft/js/job.js',
  equip: 'https://game.gtimg.cn/images/lol/act/img/tft/js/equip.js',
  hex: 'https://game.gtimg.cn/images/lol/act/img/tft/js/hex.js',
  lineups: 'https://game.gtimg.cn/images/lol/act/tftzlkauto/json/totalLineupJson/lineup_total.json'
} as const

export type TftDataFileKey = keyof typeof TENCENT_TFT_URLS

export const TFT_DATA_FILE_KEYS = Object.keys(TENCENT_TFT_URLS) as TftDataFileKey[]

export const TENCENT_CHESS_IMAGE = (name: string) =>
  `https://game.gtimg.cn/images/lol/act/img/tft/champions/${name}`

/** 腾讯的 JSON 里偶尔有未转义的换行/制表符，标准 JSON.parse 会报错 */
export function parseLooseJson<T = any>(text: string): T {
  try {
    return JSON.parse(text)
  } catch {
    // eslint-disable-next-line no-control-regex
    return JSON.parse(text.replace(/[\u0000-\u001f]/g, ' '))
  }
}

export interface TftChess {
  chessId: string
  heroId: string
  name: string
  title: string
  cost: number
  image: string
  races: string
  jobs: string
  raceIds: string[]
  jobIds: string[]
  skillName: string
  skillIntroduce: string
}

export interface TftTrait {
  id: string
  traitKey: string
  name: string
  kind: 'race' | 'job'
  introduce: string
  levels: { count: number; text: string }[]
  image: string
}

export interface TftEquip {
  id: string
  key: string
  name: string
  type: string
  effect: string
  image: string
  /** 合成公式里的两个基础装备 key */
  formula: string[]
  /** 纹章对应的羁绊 id（raceId 或 jobId），其它装备为空 */
  traitId?: string
}

export interface TftLineupHero {
  heroId: string
  equipment: string[]
  star: number
  location: string
}

export interface TftLineup {
  id: string
  name: string
  quality: string
  season: string
  version: string
  updatedAt: string
  needLevel: number | null
  heroes: TftLineupHero[]
  /** 核心（三星/主C）英雄 */
  coreHeroIds: string[]
  equipmentInfo: string
  hexInfo: string
  earlyRound: string
  midRound: string
  author: string
  /** 前期（过渡前）阵容 */
  earlyHeroes: TftLineupHero[]
  /** 中期过渡阵容 */
  midHeroes: TftLineupHero[]
  needLevelEarly: number | null
  needLevelMid: number | null
  /** 前期运营思路 */
  earlyInfo: string
  /** D 牌节奏 */
  dTimeInfo: string
  /** 站位说明 */
  locationInfo: string
  /** 阵容作者推荐的强化符文（赛前参考，不含胜率） */
  hexRecommend: string[]
  hexReplace: string[]
  /** 作者视频（腾讯视频播放页），没有为空 */
  videoUrl?: string
}

export interface TftHex {
  key: string
  name: string
  image: string
  description: string
  /** 1 银 2 金 3 彩 */
  tier: number
}

export interface TftDataMeta {
  version: string
  season: string
  time: string
}

const stripHtml = (s: string) =>
  (s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/%i:[a-zA-Z]+%/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()

const splitIds = (s: string) =>
  (s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

export function parseMeta(raw: any): TftDataMeta {
  return { version: raw?.version ?? '', season: raw?.season ?? '', time: raw?.time ?? '' }
}

export function parseChess(raw: any): TftChess[] {
  const list: any[] = Array.isArray(raw?.data) ? raw.data : []
  return list
    .map((c) => ({
      chessId: String(c.chessId ?? c.TFTID ?? ''),
      heroId: String(c.hero_EN_name ?? ''),
      name: String(c.displayName ?? ''),
      title: String(c.title ?? ''),
      cost: Number(c.price) || 0,
      image: c.name ? TENCENT_CHESS_IMAGE(c.name) : '',
      races: String(c.races ?? ''),
      jobs: String(c.jobs ?? ''),
      raceIds: splitIds(c.raceIds),
      jobIds: splitIds(c.jobIds),
      skillName: String(c.skillName ?? ''),
      skillIntroduce: stripHtml(String(c.skillIntroduce ?? ''))
    }))
    .filter((c) => c.heroId)
}

export function parseTraits(raw: any, kind: 'race' | 'job'): TftTrait[] {
  const list: any[] = Array.isArray(raw?.data) ? raw.data : []
  return list.map((t) => {
    const level = t.level && typeof t.level === 'object' ? t.level : {}
    return {
      id: String(t[kind === 'race' ? 'raceId' : 'jobId'] ?? t.traitId ?? ''),
      traitKey: String(t.characterid ?? t.alias ?? ''),
      name: String(t.name ?? ''),
      kind,
      introduce: stripHtml(String(t.introduce ?? '')),
      levels: Object.entries(level)
        .map(([count, text]) => ({ count: Number(count), text: stripHtml(String(text)) }))
        .filter((l) => Number.isFinite(l.count))
        .sort((a, b) => a.count - b.count),
      image: String(t.imagePath ?? '')
    }
  })
}

export function parseHexes(raw: any): TftHex[] {
  const data = raw?.data
  const list: any[] = Array.isArray(data)
    ? data
    : data && typeof data === 'object'
      ? Object.values(data)
      : []
  return list
    .filter((h) => h?.augments && (h.isShow === undefined || String(h.isShow) === '1'))
    .map((h) => ({
      key: String(h.augments),
      name: String(h.name ?? ''),
      image: String(h.imgUrl ?? ''),
      description: stripHtml(String(h.description ?? '')),
      tier: Number(h.type) || 0
    }))
}

export function parseEquips(raw: any): TftEquip[] {
  const list: any[] = Array.isArray(raw?.data) ? raw.data : []
  return list
    .filter((e) => e.isShow === undefined || String(e.isShow) === '1')
    .map((e) => ({
      id: String(e.equipId ?? ''),
      key: String(e.englishName ?? ''),
      name: String(e.name ?? ''),
      type: String(e.type ?? ''),
      effect: stripHtml(String(e.effect ?? '')),
      image: String(e.imagePath ?? ''),
      formula: splitIds(e.formula),
      traitId: [e.raceId, e.jobId].map((v) => String(v ?? '')).find((v) => v && v !== '0')
    }))
}

function parseHeroList(list: unknown): TftLineupHero[] {
  if (!Array.isArray(list)) return []
  return list
    .filter((h: any) => h && (h.chess_type ?? 'hero') === 'hero' && h.hero_id)
    .map((h: any) => ({
      heroId: String(h.hero_id),
      equipment: splitIds(h.equipment_id),
      star: Number(h.numStar) || 1,
      location: String(h.location ?? '')
    }))
}

/** 棋盘坐标 "行,列"（1 起，4 行 7 列），解析失败返回 null */
export function parseBoardLocation(loc: string): { row: number; col: number } | null {
  const m = /^(\d+)\s*,\s*(\d+)$/.exec(loc || '')
  if (!m) return null
  const row = Number(m[1])
  const col = Number(m[2])
  if (row < 1 || row > 4 || col < 1 || col > 7) return null
  return { row, col }
}

export function parseLineups(raw: any): TftLineup[] {
  const list: any[] = Array.isArray(raw?.lineup_list) ? raw.lineup_list : []
  const result: TftLineup[] = []

  for (const item of list) {
    let detail: any
    try {
      detail = typeof item.detail === 'string' ? parseLooseJson(item.detail) : item.detail
    } catch {
      continue
    }
    if (!detail) continue

    const heroes = parseHeroList(detail.hero_location)

    if (heroes.length === 0) continue

    let author = ''
    try {
      const a =
        typeof item.lineupauthor_data === 'string'
          ? parseLooseJson(item.lineupauthor_data)
          : item.lineupauthor_data
      author = String(a?.name ?? '')
    } catch {
      // ignore
    }

    const videoUrl = tencentVideoUrl(String(detail.lineup_vid ?? '').trim())

    result.push({
      id: String(item.id),
      name: String(detail.line_name ?? '').trim(),
      quality: String(item.quality ?? '').toUpperCase(),
      season: String(item.simulator_season ?? detail.mode_season ?? ''),
      version: String(item.simulator_edition ?? ''),
      updatedAt: String(item.update_time ?? item.rel_time ?? ''),
      needLevel: Number(detail.needLevel) || null,
      heroes,
      coreHeroIds: splitIds(detail.level_3_heros),
      equipmentInfo: String(detail.equipment_info ?? '').trim(),
      hexInfo: String(detail.hex_info ?? '').trim(),
      earlyRound: String(detail.early_round ?? ''),
      midRound: String(detail.metaphase_round ?? ''),
      author,
      earlyHeroes: parseHeroList(detail.y21_early_heros),
      midHeroes: parseHeroList(detail.y21_metaphase_heros),
      needLevelEarly: Number(detail.needLevel_early) || null,
      needLevelMid: Number(detail.needLevel_middle) || null,
      earlyInfo: String(detail.early_info ?? '').trim(),
      dTimeInfo: String(detail.d_time ?? '').trim(),
      locationInfo: String(detail.location_info ?? '').trim(),
      hexRecommend: splitIds(detail.hexbuff?.recomm),
      hexReplace: splitIds(detail.hexbuff?.replace),
      // 只在有视频时带这个键：校验会把值为 undefined 的键当成缺字段
      ...(videoUrl ? { videoUrl } : {})
    })
  }

  return sortLineups(result)
}

const QUALITY_ORDER = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D']

export function qualityRank(q: string) {
  const i = QUALITY_ORDER.indexOf(q)
  return i === -1 ? QUALITY_ORDER.length : i
}

export function sortLineups(lineups: TftLineup[]) {
  return [...lineups].sort(
    (a, b) =>
      qualityRank(a.quality) - qualityRank(b.quality) || b.updatedAt.localeCompare(a.updatedAt)
  )
}

/** 当前赛季可在商店出现的英雄（1~5 费） */
export function shopChampions(chess: TftChess[]) {
  return chess.filter((c) => c.cost >= 1 && c.cost <= 5)
}

export function countDistinctByCost(chess: TftChess[]) {
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const c of shopChampions(chess)) counts[c.cost]++
  return counts
}

/** 某个英雄在推荐阵容中的出装统计（按出现次数排序） */
export function heroItemStats(lineups: TftLineup[], heroId: string) {
  const counts = new Map<string, number>()
  let carried = 0
  for (const l of lineups) {
    for (const h of l.heroes) {
      if (h.heroId !== heroId || h.equipment.length === 0) continue
      carried++
      for (const e of h.equipment) counts.set(e, (counts.get(e) ?? 0) + 1)
    }
  }
  return {
    /** 有多少个阵容给这个英雄配了装备 */
    carried,
    items: [...counts.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
  }
}

export function lineupsWithHero(lineups: TftLineup[], heroId: string) {
  return lineups.filter((l) => l.heroes.some((h) => h.heroId === heroId))
}

/**
 * 按「手上已有的英雄」给阵容打分：分别算与前期、过渡、成型阵容的重合数，
 * 取加权最高的阶段；评级作为同分时的次序。只依赖用户手动选择，不读游戏画面或内存。
 */
export function scoreLineupsByOwned(lineups: TftLineup[], owned: string[]) {
  // 腾讯（DA_Jax19）与客户端阵容码（TFT16_Jax）的英雄 ID 写法不同，统一归一化后比较
  const set = new Set(owned.map(normalizeCharacterId))
  if (set.size === 0) return []
  const overlap = (heroes: TftLineupHero[]) => {
    const ids = new Set(heroes.map((h) => normalizeCharacterId(h.heroId)))
    let n = 0
    for (const id of ids) if (set.has(id)) n++
    return { n, total: ids.size }
  }
  return lineups
    .map((lineup) => {
      const stages = [
        { stage: 'early' as const, ...overlap(lineup.earlyHeroes ?? []), weight: 1.2 },
        { stage: 'mid' as const, ...overlap(lineup.midHeroes ?? []), weight: 1.1 },
        { stage: 'final' as const, ...overlap(lineup.heroes), weight: 1 }
      ].filter((s) => s.total > 0)
      const best = stages.reduce<(typeof stages)[number] | null>(
        (a, b) => (!a || b.n * b.weight > a.n * a.weight ? b : a),
        null
      )
      const matched = new Set(
        [...(lineup.earlyHeroes ?? []), ...(lineup.midHeroes ?? []), ...lineup.heroes]
          .map((h) => h.heroId)
          .filter((id) => set.has(normalizeCharacterId(id)))
      )
      return {
        lineup,
        stage: best?.stage ?? 'final',
        matched: [...matched],
        score: best ? best.n * best.weight : 0
      }
    })
    .filter((x) => x.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.matched.length - a.matched.length ||
        qualityRank(a.lineup.quality) - qualityRank(b.lineup.quality)
    )
}

/** 英雄强化海克斯：键名形如 DA_Annie19_HeroAugment，对应英雄 DA_Annie19 */
export function heroAugmentHeroId(hexKey: string): string | null {
  const m = /^(.+?)_HeroAugment\d*$/i.exec(hexKey)
  return m ? m[1] : null
}

export function heroAugments(hexes: TftHex[]) {
  return hexes
    .map((h) => ({ hex: h, heroId: heroAugmentHeroId(h.key) }))
    .filter((x): x is { hex: TftHex; heroId: string } => !!x.heroId)
}

/** 光明/棱彩版装备 → 普通版 id（按名称去掉前缀匹配） */
export function radiantBaseMap(equips: TftEquip[]) {
  const byName = new Map(
    equips.filter((e) => e.type === '2' && !isEmblem(e)).map((e) => [e.name, e.id])
  )
  const map = new Map<string, string>()
  for (const e of equips) {
    if (e.type !== '3') continue
    const base = byName.get(e.name.replace(/^(光明版|棱彩版)/, ''))
    if (base) map.set(e.id, base)
  }
  return map
}

/**
 * 纹章：带羁绊 id 的装备。S19 起大部分纹章改为 type 2（可用金铲铲/金锅锅合成），
 * 只有不可合成的纹章仍是 type 5，所以不能只靠 type 判断
 */
export function isEmblem(e: TftEquip) {
  return !!e.traitId && (e.type === '2' || e.type === '5')
}

/** 界面分组用的类型：纹章统一归到 '5'，其它保持腾讯原始 type */
export function equipGroupType(e: TftEquip) {
  return isEmblem(e) ? '5' : e.type
}

/** 用手里的散件（可重复）能合成哪些成装 */
export function craftableFromComponents(equips: TftEquip[], components: string[]) {
  // 腾讯的合成公式写的是散件英文名（DA_Component_BFSword），界面里选的是 equipId，统一转成 id
  const compList = equips.filter((e) => e.type === '1')
  const toId = new Map<string, string>()
  for (const e of compList) {
    toId.set(e.id, e.id)
    if (e.key) toId.set(e.key, e.id)
  }
  const have = new Map<string, number>()
  for (const c of components) {
    const id = toId.get(c) ?? c
    have.set(id, (have.get(id) ?? 0) + 1)
  }
  return equips.filter((e) => {
    if (e.type !== '2' || e.formula.length !== 2) return false
    const ids = e.formula.map((f) => toId.get(f))
    if (!ids.every(Boolean)) return false
    const [a, b] = ids as string[]
    if (a === b) return (have.get(a) ?? 0) >= 2
    return (have.get(a) ?? 0) >= 1 && (have.get(b) ?? 0) >= 1
  })
}

export interface ItemMatch {
  /** 用户选的装备 id */
  equipId: string
  /** 适合带这件装备的英雄 */
  heroId: string | null
  kind: 'exact' | 'radiant' | 'emblem' | 'craft'
}

/**
 * 按手里的装备推荐阵容：
 * - 成装/神器：阵容里有英雄带这件（光明版按普通版算）
 * - 纹章：阵容的英雄里有这个羁绊（纹章能多凑一层羁绊）
 * - 散件可合成的成装：权重减半
 */
export function scoreLineupsByItems(
  lineups: TftLineup[],
  selected: string[],
  equips: TftEquip[],
  chess: TftChess[],
  crafted: string[] = []
) {
  const equipById = new Map(equips.map((e) => [e.id, e]))
  const radiant = radiantBaseMap(equips)
  const chessByHero = new Map(chess.map((c) => [c.heroId, c]))
  const picks = [
    ...selected.map((id) => ({ id, weight: 1, crafted: false })),
    ...crafted.map((id) => ({ id, weight: 0.5, crafted: true }))
  ].filter((p) => equipById.has(p.id))
  if (!picks.length) return []

  return lineups
    .map((lineup) => {
      const heroes = lineup.heroes
      const traitIds = new Set(
        heroes.flatMap((h) => {
          const c = chessByHero.get(h.heroId)
          return c ? [...c.raceIds, ...c.jobIds] : []
        })
      )
      const matches: ItemMatch[] = []
      let score = 0
      for (const p of picks) {
        const e = equipById.get(p.id)!
        if (isEmblem(e)) {
          if (e.traitId && traitIds.has(e.traitId)) {
            matches.push({ equipId: p.id, heroId: null, kind: 'emblem' })
            score += 0.8 * p.weight
          }
          continue
        }
        const base = radiant.get(p.id) ?? p.id
        // 腾讯阵容里的装备写的是英文名（englishName，如 DA_Bloodthirster），用户选的是 equipId，两种都认
        const baseKey = equipById.get(base)?.key
        const carrier = heroes.find(
          (h) => h.equipment.includes(base) || (!!baseKey && h.equipment.includes(baseKey))
        )
        if (carrier) {
          matches.push({
            equipId: p.id,
            heroId: carrier.heroId,
            kind: p.crafted ? 'craft' : base === p.id ? 'exact' : 'radiant'
          })
          score += p.weight
        }
      }
      return { lineup, matches, score }
    })
    .filter((x) => x.score > 0)
    .sort(
      (a, b) => b.score - a.score || qualityRank(a.lineup.quality) - qualityRank(b.lineup.quality)
    )
}

/**
 * 阵容里的英雄 ID 对齐到棋子表的写法。
 * 19.2 起棋子表把 DA_19_Ahri 改成了 DA_Ahri19、DA_Seraphine19_Indie 改成了 DA_SeraphineIndie19，
 * 但腾讯的阵容 JSON 还沿用旧写法，直接按 heroId 查表会查不到头像/费用。
 * 精确匹配不上时按 normalizeCharacterId（去前缀、去数字和下划线）兜底。
 */
export function alignLineupHeroIds(lineups: TftLineup[], chess: TftChess[]): TftLineup[] {
  const exact = new Set(chess.map((c) => c.heroId))
  const loose = new Map<string, string>()
  for (const c of chess) {
    const k = normalizeCharacterId(c.heroId)
    if (k && !loose.has(k)) loose.set(k, c.heroId)
  }
  const fix = (id: string) => (exact.has(id) ? id : (loose.get(normalizeCharacterId(id)) ?? id))
  const fixHeroes = (list: TftLineupHero[]) =>
    list.map((h) => {
      const heroId = fix(h.heroId)
      return heroId === h.heroId ? h : { ...h, heroId }
    })
  return lineups.map((l) => ({
    ...l,
    heroes: fixHeroes(l.heroes),
    earlyHeroes: fixHeroes(l.earlyHeroes ?? []),
    midHeroes: fixHeroes(l.midHeroes ?? []),
    coreHeroIds: l.coreHeroIds.map(fix)
  }))
}

export interface TftDataReport {
  meta: TftDataMeta
  counts: Record<
    'chess' | 'shop' | 'traits' | 'hexes' | 'heroAugments' | 'equips' | 'lineups',
    number
  >
  /** 致命问题：解析结果明显不对（数量为 0、字段丢失、引用对不上） */
  errors: string[]
  /** 非致命问题：个别引用对不上等 */
  warnings: string[]
}

/**
 * 阵容数量下限（1.6.43，CI 用）：2026-12-18 实测 lineup_total.json 解析出 32 套（S19 / 16.24），
 * 取约 60% → 19。低于它算错误（CI 失败、GitHub 发邮件）。新赛季阵容普遍变少时要跟着调。
 */
export const TFT_LINEUP_MIN = 19
/** 阵容数量骤降告警：低于上次通过时数量的 70% 出 ::warning::（不算失败） */
export const TFT_LINEUP_DROP_RATIO = 0.7

export interface TftDataValidateOptions {
  /** 上次校验通过时的阵容数量；给了才做骤降比较 */
  previousLineups?: number | null
  /** 阵容数量下限；给了才检查（软件运行时不传，免得新赛季初阵容少时拒收数据） */
  minLineups?: number
}

/**
 * 校验一整套腾讯原始数据能否被正确解析（CI 定时检查、单测共用）。
 * raw 为各文件 parseLooseJson 后的对象，hex 允许缺失。
 */
export function validateTftData(
  raw: Partial<Record<TftDataFileKey, any>>,
  opts: TftDataValidateOptions = {}
): TftDataReport {
  const errors: string[] = []
  const warnings: string[] = []
  const chess = parseChess(raw.chess)
  const traits = [...parseTraits(raw.race, 'race'), ...parseTraits(raw.job, 'job')]
  const equips = parseEquips(raw.equip)
  const hexes = raw.hex ? parseHexes(raw.hex) : []
  const lineups = alignLineupHeroIds(parseLineups(raw.lineups), chess)
  const augs = heroAugments(hexes)
  const shop = shopChampions(chess)

  const need = (ok: boolean, msg: string) => ok || errors.push(msg)
  need(chess.length >= 40, `棋子数量异常：${chess.length}`)
  need(shop.length >= 40, `商店棋子数量异常：${shop.length}`)
  need(traits.length >= 10, `羁绊数量异常：${traits.length}`)
  need(equips.filter((e) => e.type === '1').length >= 8, '基础散件数量异常')
  need(equips.filter((e) => e.type === '2').length >= 20, '成装数量异常')
  need(lineups.length > 0, '阵容为空')
  if (lineups.length > 0 && opts.minLineups !== undefined)
    need(
      lineups.length >= opts.minLineups,
      `阵容数量 ${lineups.length} 低于下限 ${opts.minLineups}（数据可能残缺）`
    )
  const prev = opts.previousLineups
  if (lineups.length > 0 && prev && prev > 0 && lineups.length < prev * TFT_LINEUP_DROP_RATIO)
    warnings.push(
      `阵容数量骤降：${prev} → ${lineups.length}（低于上次通过时的 ${Math.round(TFT_LINEUP_DROP_RATIO * 100)}%）`
    )
  if (raw.hex) need(hexes.length >= 50, `强化符文数量异常：${hexes.length}`)

  const bad = (list: object[], name: string) => {
    for (const o of list) {
      for (const [k, v] of Object.entries(o)) {
        if (v === undefined || v === 'undefined' || (k !== 'title' && v === 'null')) {
          errors.push(`${name} 字段 ${k} 缺失`)
          return
        }
      }
    }
  }
  bad(
    chess.map(({ title: _t, ...c }) => c),
    '棋子'
  )
  bad(traits, '羁绊')
  bad(
    equips.map(({ traitId: _t, ...e }) => e),
    '装备'
  )
  bad(hexes, '强化符文')
  bad(lineups, '阵容')
  need(
    shop.every((c) => c.name && c.image && c.raceIds.length + c.jobIds.length > 0),
    '商店棋子缺少名字/头像/羁绊'
  )

  // 引用完整性
  const traitKeys = new Set(traits.flatMap((t) => [t.id, t.traitKey.toLowerCase()]))
  const missTraits = new Set(
    shop
      .flatMap((c) => [...c.raceIds, ...c.jobIds])
      .filter((id) => !traitKeys.has(id) && !traitKeys.has(id.toLowerCase()))
  )
  if (missTraits.size) warnings.push(`棋子引用了不存在的羁绊：${[...missTraits].join(',')}`)

  const chessIds = new Set(chess.map((c) => c.heroId))
  const looseIds = new Set(chess.map((c) => normalizeCharacterId(c.heroId)))
  const equipKeys = new Set(equips.flatMap((e) => [e.id, e.key]))
  const hexKeys = new Set(hexes.map((h) => h.key))
  const missHero = new Set<string>()
  const missEquip = new Set<string>()
  const missHex = new Set<string>()
  for (const l of lineups) {
    for (const h of [...l.heroes, ...l.earlyHeroes, ...l.midHeroes]) {
      if (!chessIds.has(h.heroId)) missHero.add(h.heroId)
      for (const e of h.equipment) if (!equipKeys.has(e)) missEquip.add(e)
    }
    if (hexes.length) {
      for (const x of [...l.hexRecommend, ...l.hexReplace]) if (!hexKeys.has(x)) missHex.add(x)
    }
  }
  if (missHero.size) errors.push(`阵容英雄在棋子表里找不到：${[...missHero].join(',')}`)
  if (missEquip.size) warnings.push(`阵容装备在装备表里找不到：${[...missEquip].join(',')}`)
  if (missHex.size) warnings.push(`阵容推荐的强化符文找不到：${[...missHex].join(',')}`)

  const formulaMiss = equips.filter(
    (e) => e.type === '2' && e.formula.length === 2 && !e.formula.every((f) => equipKeys.has(f))
  )
  if (formulaMiss.length)
    warnings.push(`合成公式引用了未知散件：${formulaMiss.map((e) => e.name).join(',')}`)

  const augMiss = augs.filter((a) => !looseIds.has(normalizeCharacterId(a.heroId)))
  if (augMiss.length)
    errors.push(`英雄强化找不到对应英雄：${augMiss.map((a) => a.hex.key).join(',')}`)
  if (raw.hex && augs.length === 0) warnings.push('没有解析到英雄强化（DA_<英雄>_HeroAugment）')

  return {
    meta: parseMeta(raw.chess),
    counts: {
      chess: chess.length,
      shop: shop.length,
      traits: traits.length,
      hexes: hexes.length,
      heroAugments: augs.length,
      equips: equips.length,
      lineups: lineups.length
    },
    errors,
    warnings
  }
}
