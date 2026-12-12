import { AutoMiscRankedStatus } from '@shared/shards/auto-misc'
import { makeAutoObservable, observable } from 'mobx'

export class AutoMiscSettings {
  autoReplyEnabled = false
  autoReplyEnableOnAway = false
  autoReplyText = ''

  lockOfflineStatus = false

  autoSetStatusMessageEnabled = false
  statusMessage = ''

  autoClaimEnabled = false

  autoSetRankedStatusEnabled = false
  rankedStatus: AutoMiscRankedStatus = {
    queue: 'RANKED_SOLO_5x5',
    tier: 'CHALLENGER',
    division: 'I'
  }

  constructor() {
    makeAutoObservable(this)
  }
}

export interface AutoClaimResult {
  at: number
  claimed: string[]
  manual: number
  errors: string[]
  automated: boolean
}

export class AutoMiscState {
  lastAutoClaim: AutoClaimResult | null = null

  setLastAutoClaim(v: AutoClaimResult) {
    this.lastAutoClaim = v
  }

  constructor() {
    makeAutoObservable(this, { lastAutoClaim: observable.ref })
  }
}
