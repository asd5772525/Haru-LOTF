export interface AkariReleaseArtifact {
  platform: string
  arch: string
  fileName: string
  size: number
  contentType: string
  sha256: string | null
  downloadUrl: string
}

export interface AkariRelease {
  version: string
  publishedAt: string
  description: string
  artifacts: AkariReleaseArtifact[]
}

export interface AkariConfigMetadata {
  updatedAt: string
}

export interface AkariAutoSelectTargetGameMode {
  gameMode: string
  queueTypes: string[]
}

export interface AkariAutoSelectGroup {
  groupId: string
  name: {
    'zh-CN': string
  }
  iconPath: string
  isCustom: boolean
  supportedSgpServers: string[]
  targetGameModes: AkariAutoSelectTargetGameMode[]
  positions: string[]
  additionalPicks: number[]
  additionalBans: number[]
  excludedPicks: number[]
  excludedBans: number[]
}

export interface AkariAutoSelectGroupsConfig extends AkariConfigMetadata {
  groups: AkariAutoSelectGroup[]
}

export interface AkariLeagueServerEndpoint {
  matchHistory: string
  common: string
  isTencent: boolean
  regionPathParam?: string
}

export interface AkariLeagueServersConfig extends AkariConfigMetadata {
  servers: Record<string, AkariLeagueServerEndpoint>
  serverNames: Record<string, Record<string, string>>
}

export interface AkariSupportedQueuesConfig extends AkariConfigMetadata {
  queues: number[]
}

/** 云顶静态数值表（商店概率、升级经验），放在仓库 config/tft-tables.json，换赛季 / 改数值不用发版 */
export interface AkariTftTablesConfig extends AkariConfigMetadata {
  /** 赛季 / 补丁说明，例如 "Set 19 (19.2)" */
  patch: string
  /** 等级 → [1费,2费,3费,4费,5费] 百分比，每行合计 100 */
  shopOdds: Record<string, [number, number, number, number, number]>
  /** 当前等级 → 升到下一级需要的经验 */
  xpToNext: Record<string, number>
}

export interface AkariApiConfigResourceMap {
  'auto-select/groups': AkariAutoSelectGroupsConfig
  'sgp/league-servers': AkariLeagueServersConfig
  'sgp/supported-queues': AkariSupportedQueuesConfig
  'tft/tables': AkariTftTablesConfig
}

export type AkariApiConfigResource = keyof AkariApiConfigResourceMap
