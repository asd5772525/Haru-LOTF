import { TimeoutTask } from '@main/utils/timer'
import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'

import {
  type ExtraAssetsMainContext,
  GTIMG_HERO_LIST_UPDATE_INTERVAL,
  GTIMG_KIWI_AUGMENTS_UPDATE_INTERVAL,
  OPGG_ARAM_BALANCE_UPDATE_INTERVAL
} from './context'

const HERO_LIST_CACHE_FILE = 'gtimg-hero-list-cache.json'

export class ExtraAssetsRefreshController {
  private _gtimgTask = new TimeoutTask(this._updateGtimgHeroList.bind(this))
  private _gtimgKiwiAugmentsTask = new TimeoutTask(this._updateGtimgKiwiAugments.bind(this))
  private _opggAramBalanceTask = new TimeoutTask(this._updateOpggAramBalance.bind(this))

  constructor(private readonly context: ExtraAssetsMainContext) {}

  start() {
    this._registerHttpProxy()
    void this._loadHeroListCache().finally(() => this._updateGtimgHeroList())
    void this._updateGtimgKiwiAugments()
    void this._updateOpggAramBalance()
  }

  private async _updateGtimgHeroList() {
    const { gtimg, gtimgApi, logger } = this.context

    try {
      logger.info('Gtimg: updating "hero_list"')
      const heroList = await gtimgApi.getHeroList()
      gtimg.setHeroList(heroList)
      void this._saveHeroListCache(heroList)
    } catch (error) {
      logger.warn(`Gtimg: failed to update hero list, will retry`, error)
    } finally {
      this._gtimgTask.start({ delay: GTIMG_HERO_LIST_UPDATE_INTERVAL })
    }
  }

  // 1.6.49：英雄名 / 头像离线兜底。LOL 客户端没开时，大乱斗英雄出装等页面靠腾讯 hero_list 显示英雄，
  // 落盘到 userData，断网 / 刚启动也有名字，不再显示数字 id
  private get _heroListCacheFile() {
    return join(app.getPath('userData'), HERO_LIST_CACHE_FILE)
  }

  private async _loadHeroListCache() {
    const { gtimg, logger } = this.context
    try {
      const raw = JSON.parse(await fs.readFile(this._heroListCacheFile, 'utf8'))
      if (!gtimg.heroList && Array.isArray(raw?.hero) && raw.hero.length) {
        gtimg.setHeroList(raw)
        logger.info(`Gtimg: hero_list loaded from disk cache (${raw.hero.length})`)
      }
    } catch {
      // 没有缓存或损坏，等网络
    }
  }

  private async _saveHeroListCache(heroList: unknown) {
    try {
      const file = this._heroListCacheFile
      await fs.writeFile(file + '.tmp', JSON.stringify(heroList), 'utf8')
      await fs.rename(file + '.tmp', file)
    } catch (error) {
      this.context.logger.warn('Gtimg: failed to save hero_list cache', error)
    }
  }

  private async _updateGtimgKiwiAugments() {
    const { gtimg, gtimgApi, logger } = this.context

    try {
      logger.info('Gtimg: updating "kiwi_augments"')
      const kiwiAugments = await gtimgApi.getKiwiAugments()
      gtimg.setKiwiAugments(kiwiAugments)
    } catch (error) {
      logger.warn('Gtimg: failed to update kiwi augments', error)
    } finally {
      this._gtimgKiwiAugmentsTask.start({
        delay: GTIMG_KIWI_AUGMENTS_UPDATE_INTERVAL
      })
    }
  }

  private async _updateOpggAramBalance() {
    const { logger, opgg, opggApi } = this.context

    try {
      logger.info('OP.GG: updating ARAM balance data')
      const { data } = await opggApi.getAramBalance()
      opgg.setAramBalance(data.data)
      logger.info(`OP.GG: updated ARAM balance data (${data.data.length} items)`)
    } catch (error) {
      logger.warn('OP.GG: failed to update ARAM balance data', error)
    } finally {
      this._opggAramBalanceTask.start({ delay: OPGG_ARAM_BALANCE_UPDATE_INTERVAL })
    }
  }

  private _registerHttpProxy() {
    const { appCommon, gtimgApi, mobxUtils, opggHttpClient } = this.context

    mobxUtils.reaction(
      () => appCommon.settings.httpProxy,
      (httpProxy) => {
        if (httpProxy.strategy === 'force') {
          gtimgApi.http.defaults.proxy = {
            host: httpProxy.host,
            port: httpProxy.port
          }
          opggHttpClient.defaults.proxy = {
            host: httpProxy.host,
            port: httpProxy.port
          }
        } else if (httpProxy.strategy === 'disable') {
          gtimgApi.http.defaults.proxy = false
          opggHttpClient.defaults.proxy = false
        }
      },
      { fireImmediately: true }
    )
  }
}
