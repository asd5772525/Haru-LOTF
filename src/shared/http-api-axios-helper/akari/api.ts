import {
  type AkariApiConfigResource,
  type AkariApiConfigResourceMap,
  type AkariApiLanguage,
  type AkariRelease,
  DEFAULT_AKARI_API_BASE_URL,
  DEFAULT_AKARI_API_LANGUAGE
} from '@shared/shards/akari-api'
import type { AxiosInstance } from 'axios'

import type { HttpApiRequestOptions } from '../request-options'

export class AkariApiHttpApiAxiosHelper {
  constructor(private _http: AxiosInstance) {
    if (!_http.defaults.baseURL) {
      _http.defaults.baseURL = DEFAULT_AKARI_API_BASE_URL
    }
  }

  getConfig<Resource extends AkariApiConfigResource>(
    resource: Resource,
    options: HttpApiRequestOptions = {}
  ) {
    return this._http.get<AkariApiConfigResourceMap[Resource]>(`/config/v1/${resource}`, {
      signal: options.signal
    })
  }

  getLatestRelease(
    language: AkariApiLanguage = DEFAULT_AKARI_API_LANGUAGE,
    options: HttpApiRequestOptions = {}
  ) {
    return this._http.get<AkariRelease>('/releases/v1/latest', {
      params: { lang: language },
      signal: options.signal
    })
  }
}
