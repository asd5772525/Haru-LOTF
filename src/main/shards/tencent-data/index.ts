import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  type AramHeroRank,
  TENCENT_ARAM_HERO_RANK_URL,
  parseAramHeroRank,
  recentStatDates
} from '@shared/tencent/aram-hero-rank'
import {
  TENCENT_DATA_NAMESPACE,
  TENCENT_HEXTECH_RANK_URL,
  type TencentHextechRank,
  parseTencentHextechRank
} from '@shared/tencent/hextech-rank'
import axios from 'axios'

import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'

export const TENCENT_DATA_MAIN_NAMESPACE = TENCENT_DATA_NAMESPACE

const CACHE_TTL = 30 * 60 * 1000

/**
 * 腾讯数据源（掌盟）。接口没有 CORS 头，所以放在主进程请求，渲染进程通过 IPC 调用。
 */
@Shard(TencentDataMain.id)
export class TencentDataMain implements IAkariShardInitDispose {
  static id = TENCENT_DATA_MAIN_NAMESPACE

  private readonly _logger: AkariLogger
  private readonly _cache = new Map<number, { at: number; value: TencentHextechRank }>()
  private _heroRankCache: { at: number; value: AramHeroRank } | null = null
  private _heroRankPending: Promise<AramHeroRank | null> | null = null

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain
  ) {
    this._logger = loggerFactory.create(TencentDataMain.id)
  }

  async onInit() {
    this._ipc.onCall(TencentDataMain.id, 'getHextechAugmentRank', (_, championId: number) =>
      this.getHextechAugmentRank(championId)
    )
    this._ipc.onCall(TencentDataMain.id, 'getAramHeroRank', () => this.getAramHeroRank())
  }

  /** 海克斯大乱斗英雄排行（国服），用于选人时标注推荐/不推荐 */
  getAramHeroRank(): Promise<AramHeroRank | null> {
    if (this._heroRankCache && Date.now() - this._heroRankCache.at < CACHE_TTL * 2) {
      return Promise.resolve(this._heroRankCache.value)
    }
    if (!this._heroRankPending) {
      this._heroRankPending = this._loadAramHeroRank().finally(() => {
        this._heroRankPending = null
      })
    }
    return this._heroRankPending
  }

  private async _loadAramHeroRank(): Promise<AramHeroRank | null> {
    for (const date of recentStatDates()) {
      try {
        const { data } = await axios.get(TENCENT_ARAM_HERO_RANK_URL(date), {
          timeout: 15000,
          responseType: 'json'
        })
        const parsed = parseAramHeroRank(data, date)
        if (parsed) {
          this._heroRankCache = { at: Date.now(), value: parsed }
          return parsed
        }
      } catch (error) {
        this._logger.warn(`Failed to load ARAM hero rank for ${date}`, error)
      }
    }
    return this._heroRankCache?.value ?? null
  }

  async getHextechAugmentRank(championId: number): Promise<TencentHextechRank | null> {
    if (!Number.isInteger(championId) || championId <= 0) {
      return null
    }

    const cached = this._cache.get(championId)
    if (cached && Date.now() - cached.at < CACHE_TTL) {
      return cached.value
    }

    try {
      const { data } = await axios.get(TENCENT_HEXTECH_RANK_URL(championId), {
        timeout: 10000,
        responseType: 'json'
      })
      const parsed = parseTencentHextechRank(data, championId)
      if (parsed && parsed.augments.length) {
        this._cache.set(championId, { at: Date.now(), value: parsed })
        return parsed
      }
      return null
    } catch (error) {
      this._logger.warn(`Failed to load Tencent hextech rank for ${championId}`, error)
      return null
    }
  }
}
