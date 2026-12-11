/**
 * 腾讯官方云顶资料库（lol.qq.com/tft 使用的 game.gtimg.cn 静态 JSON）的读取与整理
 * 这些文件允许跨域（Access-Control-Allow-Origin: *），渲染进程可以直接请求
 */

export const TENCENT_TFT_URLS = {
  chess: 'https://game.gtimg.cn/images/lol/act/img/tft/js/chess.js',
  race: 'https://game.gtimg.cn/images/lol/act/img/tft/js/race.js',
  job: 'https://game.gtimg.cn/images/lol/act/img/tft/js/job.js',
  equip: 'https://game.gtimg.cn/images/lol/act/img/tft/js/equip.js',
  lineups: 'https://game.gtimg.cn/images/lol/act/tftzlkauto/json/totalLineupJson/lineup_total.json'
} as const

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
      formula: splitIds(e.formula)
    }))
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

    const heroes: TftLineupHero[] = (
      Array.isArray(detail.hero_location) ? detail.hero_location : []
    )
      .filter((h: any) => (h.chess_type ?? 'hero') === 'hero' && h.hero_id)
      .map((h: any) => ({
        heroId: String(h.hero_id),
        equipment: splitIds(h.equipment_id),
        star: Number(h.numStar) || 1,
        location: String(h.location ?? '')
      }))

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
      author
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
