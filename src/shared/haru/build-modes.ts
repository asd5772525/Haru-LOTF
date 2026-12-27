/**
 * 1.6.40：哪些模式在选人时给出「推荐出装 / 装备页」，各用什么数据、关联哪张地图。
 *
 * - 大乱斗类（ARAM 极地大乱斗 / KIWI 海克斯大乱斗）：国服掌盟 + OP.GG aram，地图 12（嚎哭深渊）；
 * - 轮换娱乐模式：有 OP.GG 专属数据就用（目前只有 urf），数据太旧（不同赛季）就退回大乱斗出装；
 *   其它模式直接用大乱斗出装（大乱斗是 OP.GG 里唯一「不分路」的常驻数据，比按分路的排位更接近娱乐模式）；
 * - 斗魂竞技场（CHERRY）装备体系不同（22xxxx 竞技场装备、没有鞋 / 商店结构不同），不做；
 *   云顶、无尽狂潮（STRAWBERRY）、普通 / 排位峡谷（CLASSIC，按分路）也不在这里处理。
 */

export type BuildModeKind = 'aram' | 'special'

export interface BuildModeSpec {
  /** LCU gameMode */
  gameMode: string
  /** 界面上的名字 */
  label: string
  kind: BuildModeKind
  /** 装备页 associatedMaps 的默认地图（会优先用 gameflow session 里的 map.id） */
  mapId: number
  /** OP.GG 有专属数据的模式（/api/{region}/champions/{mode}/...） */
  opggMode: string | null
}

export const BUILD_MODES: Record<string, BuildModeSpec> = {
  ARAM: { gameMode: 'ARAM', label: '极地大乱斗', kind: 'aram', mapId: 12, opggMode: 'aram' },
  KIWI: { gameMode: 'KIWI', label: '海克斯大乱斗', kind: 'aram', mapId: 12, opggMode: 'aram' },
  URF: { gameMode: 'URF', label: '无限火力', kind: 'special', mapId: 11, opggMode: 'urf' },
  ARURF: { gameMode: 'ARURF', label: '随机无限火力', kind: 'special', mapId: 11, opggMode: 'urf' },
  ONEFORALL: {
    gameMode: 'ONEFORALL',
    label: '克隆大作战',
    kind: 'special',
    mapId: 11,
    opggMode: null
  },
  NEXUSBLITZ: {
    gameMode: 'NEXUSBLITZ',
    label: '极限闪击',
    kind: 'special',
    mapId: 21,
    opggMode: 'nexus_blitz'
  },
  ULTBOOK: { gameMode: 'ULTBOOK', label: '终极魔典', kind: 'special', mapId: 11, opggMode: null },
  ARSR: { gameMode: 'ARSR', label: '峡谷大乱斗', kind: 'special', mapId: 11, opggMode: null },
  DOOMBOTSTEEMO: {
    gameMode: 'DOOMBOTSTEEMO',
    label: '末日人机',
    kind: 'special',
    mapId: 11,
    opggMode: null
  },
  RUBY: { gameMode: 'RUBY', label: '末日人机', kind: 'special', mapId: 11, opggMode: null },
  FIRSTBLOOD: {
    gameMode: 'FIRSTBLOOD',
    label: '雪球大作战',
    kind: 'special',
    mapId: 12,
    opggMode: null
  },
  KINGPORO: { gameMode: 'KINGPORO', label: '魄罗王', kind: 'special', mapId: 12, opggMode: null }
}

/** 明确不做的模式（装备体系不兼容或不是 LoL 对局） */
export const UNSUPPORTED_BUILD_MODES = new Set([
  'CHERRY',
  'STRAWBERRY',
  'TFT',
  'CLASSIC',
  'PRACTICETOOL',
  'TUTORIAL'
])

/** 无限火力的队列里有一部分是「随机英雄」的 ARURF，但 gameMode 都是 URF */
const ARURF_QUEUES = new Set([900, 1010, 1011, 1012])

export interface ResolvedBuildMode extends BuildModeSpec {
  /** 实际关联的地图（session 里有就用 session 的） */
  mapId: number
}

export function resolveBuildMode(
  gameMode: string | null | undefined,
  opts: { queueId?: number | null; mapId?: number | null } = {}
): ResolvedBuildMode | null {
  if (!gameMode || UNSUPPORTED_BUILD_MODES.has(gameMode)) return null
  let spec = BUILD_MODES[gameMode]
  if (!spec) return null
  if (gameMode === 'URF' && opts.queueId && ARURF_QUEUES.has(opts.queueId)) spec = BUILD_MODES.ARURF
  const mapId = opts.mapId && opts.mapId > 0 ? opts.mapId : spec.mapId
  return { ...spec, mapId }
}

export const isAramLikeMode = (gameMode: string | null | undefined) =>
  !!gameMode && BUILD_MODES[gameMode]?.kind === 'aram'

/** 所有给出出装的模式（大乱斗页在这些模式的选人里接管） */
export const BUILD_MODE_KEYS = new Set(Object.keys(BUILD_MODES))

const parseVer = (v: string | null | undefined) => {
  const m = /^(\d+)\.(\d+)/.exec(v ?? '')
  return m ? { major: Number(m[1]), minor: Number(m[2]) } : null
}

/**
 * 模式专属数据能不能用：和大乱斗当前版本同一个赛季（大版本号相同），且不超过 maxMinorGap 个小版本。
 * 例：urf 16.04 vs aram 16.24 → 可用（标「旧版本」）；nexus_blitz 13.23 → 不可用（装备系统早就改了）。
 */
export function modeDataUsable(
  modeVersion: string | null | undefined,
  currentVersion: string | null | undefined,
  maxMinorGap = 24
): { usable: boolean; outdated: boolean } {
  const a = parseVer(modeVersion)
  const b = parseVer(currentVersion)
  if (!a) return { usable: false, outdated: false }
  if (!b) return { usable: true, outdated: false }
  if (a.major !== b.major) return { usable: false, outdated: true }
  const gap = b.minor - a.minor
  if (gap > maxMinorGap) return { usable: false, outdated: true }
  return { usable: true, outdated: gap > 2 }
}
