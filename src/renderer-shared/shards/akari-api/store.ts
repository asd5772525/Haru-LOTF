import type { AkariFeatureGateSnapshot, AkariTftTablesConfig } from '@shared/shards/akari-api'
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

export const useAkariApiStore = defineStore('shard:akari-api-renderer', () => {
  const featureGates = shallowRef<AkariFeatureGateSnapshot | null>(null)
  /** 云顶数值表（远程 config/tft-tables.json；未同步到时为 null，用内置数值） */
  const tftTables = shallowRef<AkariTftTablesConfig | null>(null)

  return {
    featureGates,
    tftTables
  }
})
