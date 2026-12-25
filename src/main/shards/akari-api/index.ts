import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'

import { AppCommonMain } from '../app-common'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { MobxUtilsMain } from '../mobx-utils'
import { SettingFactoryMain } from '../setting-factory'
import { SetterSettingService } from '../setting-factory/setter-setting-service'
import { AkariApiConfigLoader } from './config-loader'
import type { AkariApiMainContext } from './context'
import { AkariApiReleaseLoader } from './release-loader'
import { AkariApiState } from './state'

/**
 * 1.6.60：原 LeagueAkari 的 Akari 服务器客户端（bootstrap / akari:// 代理 / 公告等）已删除；
 * 这里只剩：从本仓库 config/ 读远程配置、从 GitHub Releases 读最新版本。
 */
@Shard(AkariApiMain.id)
export class AkariApiMain implements IAkariShardInitDispose {
  static readonly id = 'akari-api-main'

  public readonly state = new AkariApiState()

  private readonly _logger: AkariLogger
  private readonly _settingService: SetterSettingService
  private readonly _context: AkariApiMainContext
  private readonly _configLoader: AkariApiConfigLoader
  private readonly _releaseLoader: AkariApiReleaseLoader

  constructor(
    _loggerFactory: LoggerFactoryMain,
    _settingFactory: SettingFactoryMain,
    _mobxUtils: MobxUtilsMain,
    _appCommon: AppCommonMain
  ) {
    this._logger = _loggerFactory.create(AkariApiMain.id)
    this._settingService = _settingFactory.register(AkariApiMain.id)

    this._context = {
      state: this.state,
      logger: this._logger,
      settingService: this._settingService,
      mobxUtils: _mobxUtils,
      appCommon: _appCommon
    }
    this._configLoader = new AkariApiConfigLoader(this._context)
    this._releaseLoader = new AkariApiReleaseLoader(this._context)
  }

  async onInit() {
    this._setupState()

    try {
      await this._configLoader.initFromLocal()
    } catch (error) {
      this._logger.warn('Failed to load config cache', error)
    }

    this._configLoader.watch()
  }

  async onDispose() {
    this._configLoader.dispose()
  }

  updateLatestRelease() {
    return this._releaseLoader.updateLatestRelease()
  }

  private _setupState() {
    this._context.mobxUtils.propSync(AkariApiMain.id, 'state', this.state, ['tftTables'])
  }
}
