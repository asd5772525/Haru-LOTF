import type { AutoMiscRankedStatus } from '@shared/shards/auto-misc'
import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'

export interface AutoClaimResult {
  at: number
  claimed: string[]
  manual: number
  errors: string[]
  automated: boolean
}

export const useAutoMiscStore = defineStore('shard:auto-misc-renderer', () => {
  const settings = shallowReactive({
    autoReplyEnabled: false,
    autoReplyEnableOnAway: false,
    autoReplyText: '',
    lockOfflineStatus: false,
    autoSetStatusMessageEnabled: false,
    statusMessage: '',
    autoClaimEnabled: false,
    autoSetRankedStatusEnabled: false,
    rankedStatus: {
      queue: 'RANKED_SOLO_5x5',
      tier: 'CHALLENGER',
      division: 'I'
    } as AutoMiscRankedStatus
  })

  const state = shallowReactive({
    lastAutoClaim: null as AutoClaimResult | null
  })

  return {
    settings,
    state
  }
})
