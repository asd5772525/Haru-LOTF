/**
 * 云顶之弈 Team Planner 阵容码编解码（不联网，纯计算）
 *
 * v2（Set 15 起）：`02` + 10 个槽位 × 3 位十六进制 team_planner_code + `TFTSetXX`
 * v1（旧版）：`01` + 10 个槽位 × 2 位十六进制序号 + `TFTSetXX`
 * 空槽位写 0。参考 ttkienn/TFT-Team-Planner-Code。
 */

export const TEAM_CODE_SLOTS = 10

const TEAM_CODE_REGEX = /^(0[12])([0-9a-fA-F]*?)(TFTSet\d+(?:_Act\d+)?)$/i

export interface DecodedTeamCode {
  version: 1 | 2
  /** 非零的英雄代码，按槽位顺序 */
  codes: number[]
  setKey: string
}

export class TeamCodeError extends Error {}

export function encodeTeamCode(codes: number[], setKey: string): string {
  if (!/^TFTSet\d+(?:_Act\d+)?$/i.test(setKey)) {
    throw new TeamCodeError(`无效的赛季标识: ${setKey}`)
  }

  const valid = codes.filter((c) => Number.isInteger(c) && c > 0)

  if (valid.length > TEAM_CODE_SLOTS) {
    throw new TeamCodeError(`阵容最多 ${TEAM_CODE_SLOTS} 个英雄，当前 ${valid.length} 个`)
  }

  for (const c of valid) {
    if (c > 0xfff) {
      throw new TeamCodeError(`英雄代码超出范围: ${c}`)
    }
  }

  const slots = [...valid, ...Array(TEAM_CODE_SLOTS - valid.length).fill(0)]
  return '02' + slots.map((c) => c.toString(16).padStart(3, '0')).join('') + setKey
}

export function decodeTeamCode(raw: string): DecodedTeamCode {
  const code = raw.trim()
  const match = code.match(TEAM_CODE_REGEX)

  if (!match) {
    throw new TeamCodeError('阵容码格式不正确')
  }

  const [, prefix, hex, setKey] = match
  const version = prefix === '02' ? 2 : 1
  const size = version === 2 ? 3 : 2

  if (hex.length % size !== 0) {
    throw new TeamCodeError('阵容码长度不正确')
  }

  const codes: number[] = []
  for (let i = 0; i < hex.length; i += size) {
    const value = parseInt(hex.slice(i, i + size), 16)
    if (value !== 0) {
      codes.push(value)
    }
  }

  return { version, codes, setKey }
}

/** 客户端 tftchampions-teamplanner.json 中的单个英雄 */
export interface TeamPlannerChampion {
  character_id: string
  display_name: string
  tier: number
  team_planner_code?: number
  squareIconPath?: string
}

export type TeamPlannerData = Record<string, TeamPlannerChampion[]>

/** 取最新的赛季键（数字最大，同数字时 Act 最大） */
export function latestSetKey(data: TeamPlannerData): string | null {
  const keys = Object.keys(data).filter((k) => /^TFTSet\d+/i.test(k))
  if (keys.length === 0) {
    return null
  }

  const rank = (k: string) => {
    const m = k.match(/^TFTSet(\d+)(?:_Act(\d+))?/i)!
    return Number(m[1]) * 1000 + Number(m[2] ?? 0)
  }

  return keys.sort((a, b) => rank(b) - rank(a))[0]
}

/** 归一化英雄 ID，用来在腾讯资料库与客户端数据之间做宽松匹配 */
export function normalizeCharacterId(id: string) {
  return id
    .toLowerCase()
    .replace(/^(tft\d*|da)_/, '')
    .replace(/[^a-z]/g, '')
}

export interface ResolvedTeam {
  setKey: string
  code: string
  matched: TeamPlannerChampion[]
  /** 客户端数据里找不到的英雄 ID */
  missing: string[]
}

/** 把一组英雄 ID（如 DA_Jax19）转成阵容码；找不到的英雄会被跳过并列出 */
export function buildTeamCodeFromIds(
  characterIds: string[],
  data: TeamPlannerData,
  setKey = latestSetKey(data)
): ResolvedTeam {
  if (!setKey || !data[setKey]) {
    throw new TeamCodeError('客户端阵容数据为空，请确认已连接客户端')
  }

  const champions = data[setKey].filter((c) => c.team_planner_code)
  const exact = new Map(champions.map((c) => [c.character_id.toLowerCase(), c]))
  const loose = new Map<string, TeamPlannerChampion>()
  for (const c of champions) {
    const key = normalizeCharacterId(c.character_id)
    if (!loose.has(key)) {
      loose.set(key, c)
    }
  }

  const matched: TeamPlannerChampion[] = []
  const missing: string[] = []
  const seen = new Set<string>()

  for (const id of characterIds) {
    if (!id || seen.has(id)) {
      continue
    }
    seen.add(id)

    const hit = exact.get(id.toLowerCase()) ?? loose.get(normalizeCharacterId(id))
    if (hit && !matched.includes(hit)) {
      matched.push(hit)
    } else if (!hit) {
      missing.push(id)
    }
  }

  const limited = matched.slice(0, TEAM_CODE_SLOTS)
  return {
    setKey,
    code: encodeTeamCode(
      limited.map((c) => c.team_planner_code!),
      setKey
    ),
    matched: limited,
    missing
  }
}

/** 把阵容码还原成英雄列表 */
export function resolveTeamCode(raw: string, data: TeamPlannerData) {
  const decoded = decodeTeamCode(raw)
  const pool = data[decoded.setKey]
  if (!pool) {
    throw new TeamCodeError(`客户端没有 ${decoded.setKey} 的数据（可能是旧赛季的阵容码）`)
  }

  let lookup: Map<number, TeamPlannerChampion>
  if (decoded.version === 2) {
    lookup = new Map(pool.filter((c) => c.team_planner_code).map((c) => [c.team_planner_code!, c]))
  } else {
    const sorted = [...pool].sort((a, b) => a.character_id.localeCompare(b.character_id))
    lookup = new Map(sorted.map((c, i) => [i + 1, c]))
  }

  return {
    ...decoded,
    champions: decoded.codes.map((c) => lookup.get(c)).filter((c): c is TeamPlannerChampion => !!c)
  }
}
