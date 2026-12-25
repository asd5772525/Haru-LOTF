import {
  type AkariApiConfigResource,
  AkariAutoSelectGroupsConfigSchema,
  AkariLeagueServersConfigSchema,
  AkariSupportedQueuesConfigSchema,
  AkariTftTablesConfigSchema
} from '@shared/shards/akari-api'

import { AKARI_API_CACHED_RESOURCE_UPDATE_INTERVAL } from './context'
import type { AkariApiState } from './state'

interface CachedResourceSchema<T extends object> {
  safeParse(data: unknown): { success: true; data: T } | { success: false; error: unknown }
}

export interface CachedResource<T extends object> {
  id: string
  name: string
  resource: AkariApiConfigResource
  /** 仓库 config/ 目录下的文件名 */
  remoteFile: string
  cachePath: string
  intervalMs: number
  schema: CachedResourceSchema<T>
  getTimestamp: (data: T) => string
  getCurrentTimestamp: (state: AkariApiState) => string
  apply: (state: AkariApiState, data: T) => void
  getUpdating: (state: AkariApiState) => boolean
  setUpdating: (state: AkariApiState, isUpdating: boolean) => void
}

export const AKARI_API_CACHED_RESOURCES: CachedResource<any>[] = [
  {
    id: 'supportedQueues',
    name: 'supported queues',
    resource: 'sgp/supported-queues',
    remoteFile: 'supported-queues.json',
    cachePath: 'config/v1/sgp/supported-queues.json',
    intervalMs: AKARI_API_CACHED_RESOURCE_UPDATE_INTERVAL,
    schema: AkariSupportedQueuesConfigSchema,
    getTimestamp: (data) => data.updatedAt,
    getCurrentTimestamp: (state) => state.supportedQueues.updatedAt,
    apply: (state, data) => state.setSupportedQueues(data),
    getUpdating: (state) => state.isUpdatingSupportedQueues,
    setUpdating: (state, isUpdating) => state.setUpdatingSupportedQueues(isUpdating)
  },
  {
    id: 'leagueServers',
    name: 'league servers',
    resource: 'sgp/league-servers',
    remoteFile: 'league-servers.json',
    cachePath: 'config/v1/sgp/league-servers.json',
    intervalMs: AKARI_API_CACHED_RESOURCE_UPDATE_INTERVAL,
    schema: AkariLeagueServersConfigSchema,
    getTimestamp: (data) => data.updatedAt,
    getCurrentTimestamp: (state) => state.leagueServers.updatedAt,
    apply: (state, data) => state.setLeagueServers(data),
    getUpdating: (state) => state.isUpdatingLeagueServers,
    setUpdating: (state, isUpdating) => state.setUpdatingLeagueServers(isUpdating)
  },
  {
    id: 'autoSelectGroups',
    name: 'auto select groups',
    resource: 'auto-select/groups',
    remoteFile: 'auto-select-groups.json',
    cachePath: 'config/v1/auto-select/groups.json',
    intervalMs: AKARI_API_CACHED_RESOURCE_UPDATE_INTERVAL,
    schema: AkariAutoSelectGroupsConfigSchema,
    getTimestamp: (data) => data.updatedAt,
    getCurrentTimestamp: (state) => state.autoSelectGroups.updatedAt,
    apply: (state, data) => state.setAutoSelectGroups(data),
    getUpdating: (state) => state.isUpdatingAutoSelectGroups,
    setUpdating: (state, isUpdating) => state.setUpdatingAutoSelectGroups(isUpdating)
  },
  {
    id: 'tftTables',
    name: 'tft tables',
    resource: 'tft/tables',
    remoteFile: 'tft-tables.json',
    cachePath: 'config/v1/tft/tables.json',
    intervalMs: AKARI_API_CACHED_RESOURCE_UPDATE_INTERVAL,
    schema: AkariTftTablesConfigSchema,
    getTimestamp: (data) => data.updatedAt,
    getCurrentTimestamp: (state) => state.tftTables.updatedAt,
    apply: (state, data) => state.setTftTables(data),
    getUpdating: (state) => state.isUpdatingTftTables,
    setUpdating: (state, isUpdating) => state.setUpdatingTftTables(isUpdating)
  }
]
