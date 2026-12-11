import { getSgpServerId, guessTencentSgpServer } from '@shared/utils/sgp'
import { makeAutoObservable } from 'mobx'

import type { AkariApiMain } from '../akari-api'
import type { LeagueClientMain } from '../league-client'

export class SgpState {
  get leagueServers() {
    const configured = this._akariApi.state.leagueServers
    const auth = this._leagueClient.state.auth
    if (!auth) {
      return configured
    }

    // 新开的国服大区还没写进配置时，按规则推测一个地址先用着
    const sgpServerId = getSgpServerId(auth.region, auth.rsoPlatformId).toUpperCase()
    if (configured.servers[sgpServerId]) {
      return configured
    }
    const guessed = guessTencentSgpServer(sgpServerId)
    if (!guessed) {
      return configured
    }
    return { ...configured, servers: { ...configured.servers, [sgpServerId]: guessed } }
  }

  get availability() {
    if (!this._leagueClient.state.auth) {
      return {
        region: '',
        rsoPlatform: '',
        sgpServerId: '',
        serversSupported: {
          matchHistory: false,
          common: false
        }
      }
    }

    const sgpServerId = getSgpServerId(
      this._leagueClient.state.auth.region,
      this._leagueClient.state.auth.rsoPlatformId
    )
    const supported = this.leagueServers.servers[sgpServerId.toUpperCase()] || {
      matchHistory: false,
      common: false
    }

    return {
      region: this._leagueClient.state.auth.region,
      rsoPlatform: this._leagueClient.state.auth.rsoPlatformId,
      sgpServerId,
      serversSupported: {
        matchHistory: supported.matchHistory,
        common: supported.common
      }
    }
  }

  // 用一个标记位来延迟更新
  isEntitlementsTokenSet = false
  isLeagueSessionTokenSet = false

  get supportedQueues() {
    const configuredQueues = this._akariApi.state.supportedQueues.queues
    const currentQueueId = [
      this._leagueClient.data.lobby.lobby?.gameConfig.queueId,
      this._leagueClient.data.gameflow.session?.gameData.queue.id
    ].find((queueId) => queueId !== undefined && queueId > 0)

    if (
      currentQueueId === undefined ||
      !this._leagueClient.data.gameData.queues[currentQueueId] ||
      configuredQueues.includes(currentQueueId)
    ) {
      return configuredQueues
    }

    return [currentQueueId, ...configuredQueues]
  }

  connectionSuccessesCounted = 0
  connectionFailuresCounted = 0

  setEntitlementsTokenSet(value: boolean) {
    this.isEntitlementsTokenSet = value
  }

  setLeagueSessionTokenSet(value: boolean) {
    this.isLeagueSessionTokenSet = value
  }

  setConnectionSuccessesCount(value: number) {
    this.connectionSuccessesCounted = value
  }

  setConnectionFailuresCount(value: number) {
    this.connectionFailuresCounted = value
  }

  get isTokenReady() {
    return this.isEntitlementsTokenSet && this.isLeagueSessionTokenSet
  }

  constructor(
    private _leagueClient: LeagueClientMain,
    private _akariApi: AkariApiMain
  ) {
    makeAutoObservable(this)
  }
}
