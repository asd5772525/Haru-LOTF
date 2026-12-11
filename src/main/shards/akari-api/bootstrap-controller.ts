import { AkariApiHttpApiAxiosHelper } from '@shared/http-api-axios-helper/akari/api'
import { AkariStaticHttpApiAxiosHelper } from '@shared/http-api-axios-helper/akari/static'
import {
  type AkariApiBootstrapDocument,
  DEFAULT_AKARI_SERVICE_BASE_URLS,
  parseAkariApiBootstrapDocument
} from '@shared/shards/akari-api'
import axios from 'axios'
import { app } from 'electron'

import type { AkariLogger } from '../logger-factory'
import type { SetterSettingService } from '../setting-factory/setter-setting-service'

export const AKARI_API_BOOTSTRAP_CACHE_PATH = 'bootstrap.json'

const AKARI_API_REQUEST_TIMEOUT = 10_000

export class AkariApiBootstrapController {

  public readonly apiHttp = axios.create({
    baseURL: DEFAULT_AKARI_SERVICE_BASE_URLS.api,
    timeout: AKARI_API_REQUEST_TIMEOUT,
    headers: {
      Accept: 'application/json',
      'User-Agent': `Haru-LOTF/${app.getVersion()}`,
      'x-akari-version': app.getVersion()
    }
  })
  public readonly staticHttp = axios.create({
    baseURL: DEFAULT_AKARI_SERVICE_BASE_URLS.static,
    timeout: AKARI_API_REQUEST_TIMEOUT,
    headers: {
      'User-Agent': `Haru-LOTF/${app.getVersion()}`,
      'x-akari-version': app.getVersion()
    }
  })
  public readonly api = new AkariApiHttpApiAxiosHelper(this.apiHttp)
  public readonly staticAssets = new AkariStaticHttpApiAxiosHelper(this.staticHttp)

  constructor(
    private readonly _settingService: SetterSettingService,
    private readonly _logger: AkariLogger
  ) {}

  async init() {
    try {
      await this._loadFromLocal()
    } catch (error) {
      this._logger.warn('Failed to load bootstrap from local cache', error)
    }

    // 不再从 npm 拉取 Akari 服务器地址：本程序不连接 Akari 服务器
  }

  private async _loadFromLocal() {
    if (!(await this._settingService.jsonConfigFileExists(AKARI_API_BOOTSTRAP_CACHE_PATH))) {
      return
    }

    let bootstrap: AkariApiBootstrapDocument
    try {
      const cached = await this._settingService.readFromJsonConfigFile(
        AKARI_API_BOOTSTRAP_CACHE_PATH
      )
      bootstrap = parseAkariApiBootstrapDocument(cached)
    } catch (error) {
      try {
        await this._settingService.deleteJsonConfigFile(AKARI_API_BOOTSTRAP_CACHE_PATH)
      } catch (deleteError) {
        this._logger.warn('Failed to delete invalid bootstrap cache', deleteError)
      }
      throw error
    }

    this._applyBootstrap(bootstrap)
    this._logger.info(`Loaded bootstrap generation ${bootstrap.generation}`)
  }

  private _applyBootstrap(bootstrap: AkariApiBootstrapDocument) {
    this.apiHttp.defaults.baseURL = bootstrap.baseUrls.api
    this.staticHttp.defaults.baseURL = bootstrap.baseUrls.static
  }
}
