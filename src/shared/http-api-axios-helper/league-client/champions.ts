import { AxiosInstance } from 'axios'

import type { HttpApiRequestOptions } from '../request-options'

/** 1.6.60：英雄榜「我的英雄池」用 —— 当前账号的英雄拥有情况（精简版） */
export interface OwnedChampionMinimal {
  id: number
  name?: string
  freeToPlay?: boolean
  ownership?: {
    owned?: boolean
    loyaltyReward?: boolean
    xboxGPReward?: boolean
    rental?: { rented?: boolean; endDate?: number } | null
  } | null
}

/** 1.6.68：某英雄的皮肤（含是否拥有），指挥台「我的皮肤」用 */
export interface ChampionSkinItem {
  id: number
  name: string
  isBase?: boolean
  splashPath?: string
  uncenteredSplashPath?: string
  loadScreenPath?: string
  tilePath?: string
  /** 1.6.83：kEpic / kLegendary / kMythic / kUltimate / kTranscendent / kExalted */
  rarity?: string
  ownership?: { owned?: boolean } | null
  /** 1.6.98 */
  chromas?: { id: number }[] | null
}

export class ChampionsHttpApi {
  constructor(private _http: AxiosInstance) {}

  getOwnedChampionsMinimal(options: HttpApiRequestOptions = {}) {
    return this._http.get<OwnedChampionMinimal[]>('/lol-champions/v1/owned-champions-minimal', {
      signal: options.signal
    })
  }

  getChampionSkins(summonerId: number, championId: number, options: HttpApiRequestOptions = {}) {
    return this._http.get<ChampionSkinItem[]>(
      `/lol-champions/v1/inventories/${summonerId}/champions/${championId}/skins`,
      { signal: options.signal }
    )
  }
}
