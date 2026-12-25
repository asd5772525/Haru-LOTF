export const DEFAULT_AKARI_API_BASE_URL = 'https://akari-api.yuru-yuri.com'
export const DEFAULT_AKARI_STATIC_BASE_URL = 'https://akari-static.yuru-yuri.com'

export interface AkariServiceBaseUrls {
  api: string
  static: string
}

export const DEFAULT_AKARI_SERVICE_BASE_URLS: Readonly<AkariServiceBaseUrls> = Object.freeze({
  api: DEFAULT_AKARI_API_BASE_URL,
  static: DEFAULT_AKARI_STATIC_BASE_URL
})

export interface AkariApiBootstrapDocument {
  schemaVersion: 1
  generation: number
  baseUrls: AkariServiceBaseUrls
}

export type AkariApiLanguage = 'zh-CN' | 'en'
export const DEFAULT_AKARI_API_LANGUAGE: AkariApiLanguage = 'zh-CN'

export type AkariNoticeSeverity = 'low' | 'medium' | 'high'

export interface AkariNotice {
  revision: string
  language: AkariApiLanguage
  severity: AkariNoticeSeverity
  summary: string
  contentType: 'text/markdown'
  content: string
  updatedAt: string
}

export type AkariContactChannelPlatform =
  'qq' | 'telegram' | 'discord' | 'email' | 'website' | 'other'

export interface AkariContactChannel {
  id: string
  platform: AkariContactChannelPlatform
  name: string
  identifier: string
  url: string
  password: string | null
}

export interface AkariContactChannels {
  channels: AkariContactChannel[]
  updatedAt: string
}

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

export interface AkariApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export interface AkariStatisticsRecordCreated {
  id: number
}

export interface AkariConfigMetadata {
  updatedAt: string
}

export type AkariFeatureGatePlatform = 'win32' | 'darwin'

export interface AkariFeatureGateRuntimeRule {
  platforms?: AkariFeatureGatePlatform[]
  minVersionInclusive?: string
  maxVersionExclusive?: string
  sgpServers?: string[]
}

export interface AkariFeatureGateSnapshot extends AkariConfigMetadata {
  gates: Record<string, AkariFeatureGateRuntimeRule>
}

export interface AkariAutoSelectTargetGameMode {
  gameMode: string
  queueTypes: string[]
}

export interface AkariAutoSelectGroup {
  groupId: string
  name: {
    'zh-CN': string
    en: string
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
  'app/feature-gates': AkariFeatureGateSnapshot
  'auto-select/groups': AkariAutoSelectGroupsConfig
  'sgp/league-servers': AkariLeagueServersConfig
  'sgp/supported-queues': AkariSupportedQueuesConfig
  'tft/tables': AkariTftTablesConfig
}

export type AkariApiConfigResource = keyof AkariApiConfigResourceMap
