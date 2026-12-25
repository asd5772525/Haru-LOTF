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

export class ChampionsHttpApi {
  constructor(private _http: AxiosInstance) {}

  getOwnedChampionsMinimal(options: HttpApiRequestOptions = {}) {
    return this._http.get<OwnedChampionMinimal[]>('/lol-champions/v1/owned-champions-minimal', {
      signal: options.signal
    })
  }
}
