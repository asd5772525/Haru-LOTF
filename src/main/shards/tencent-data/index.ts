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
  HEXTECH_PARSE_VERSION,
  parseTencentHextechRank
} from '@shared/tencent/hextech-rank'
import { app } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { TftMetaService } from './tft-meta'
import { createZmHttp } from './zm-http'

export const TENCENT_DATA_MAIN_NAMESPACE = TENCENT_DATA_NAMESPACE

const CACHE_TTL = 30 * 60 * 1000
const DISK_CACHE_FILE = 'tencent-data-cache.json'
const DISK_CACHE_MAX_CHAMPIONS = 300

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

  private _saveTimer: NodeJS.Timeout | null = null

  /** 1.6.42：掌盟专用实例（3 次重试，只重试网络错误 / 429），不用全局 axios */
  private readonly _http = createZmHttp()

  private get _diskCachePath() {
    return join(app.getPath('userData'), DISK_CACHE_FILE)
  }

  /** 读本地缓存：接口挂了或断网时还能看到上次的数据 */
  private async _loadDiskCache() {
    try {
      const raw = JSON.parse(await readFile(this._diskCachePath, 'utf-8'))
      for (const [id, v] of Object.entries<any>(raw?.hextech ?? {})) {
        if (v?.value?.augments?.length) this._cache.set(Number(id), v)
      }
      if (raw?.heroRank?.value?.heroes?.length) this._heroRankCache = raw.heroRank
    } catch {
      // 没有缓存或损坏：忽略
    }
  }

  private _scheduleSave() {
    if (this._saveTimer) return
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null
      const entries = [...this._cache.entries()]
        .sort((a, b) => b[1].at - a[1].at)
        .slice(0, DISK_CACHE_MAX_CHAMPIONS)
      const data = { hextech: Object.fromEntries(entries), heroRank: this._heroRankCache }
      writeFile(this._diskCachePath, JSON.stringify(data)).catch((e) =>
        this._logger.warn('Failed to save Tencent data cache', e)
      )
    }, 3000)
  }

  async onDispose() {
    if (this._saveTimer) clearTimeout(this._saveTimer)
    this._tftMeta?.dispose()
  }

  /** 1.6.42 云顶高分段阵容 / 强化榜 */
  private _tftMeta: TftMetaService | null = null

  async onInit() {
    await this._loadDiskCache()

    this._tftMeta = new TftMetaService(
      this._logger,
      this._http,
      join(app.getPath('userData'), 'tft-meta-cache.json'),
      (e) => this._ipc.sendEvent(TencentDataMain.id, 'tft-meta-updated', e)
    )
    await this._tftMeta.init()
    const meta = this._tftMeta
    this._ipc.onCall(TencentDataMain.id, 'getTftMeta', (_, force?: boolean) => meta.getMeta(!!force))
    this._ipc.onCall(TencentDataMain.id, 'peekTftMeta', () => meta.peekMeta())
    this._ipc.onCall(TencentDataMain.id, 'getTftMetaDetail', (_, key: string, params: Record<string, string>) =>
      meta.getDetail(String(key), params ?? {})
    )
    this._ipc.onCall(TencentDataMain.id, 'getTftAugmentRank', (_, tier: string, force?: boolean) =>
      meta.getAugmentRank((['0', '1', '255'].includes(tier) ? tier : '0') as '0' | '1' | '255', !!force)
    )
    this._ipc.onCall(TencentDataMain.id, 'checkTftVersion', () => meta.checkVersion())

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
        const { data } = await this._http.get(TENCENT_ARAM_HERO_RANK_URL(date), {
          timeout: 15000,
          responseType: 'json'
        })
        const parsed = parseAramHeroRank(data, date)
        if (parsed) {
          this._heroRankCache = { at: Date.now(), value: parsed }
          this._scheduleSave()
          return parsed
        }
      } catch (error) {
        this._logger.warn(`Failed to load ARAM hero rank for ${date}`, error)
      }
    }
    // 全部失败：返回本地缓存（标记为离线数据）
    return this._heroRankCache ? { ...this._heroRankCache.value, stale: true } : null
  }

  async getHextechAugmentRank(championId: number): Promise<TencentHextechRank | null> {
    if (!Number.isInteger(championId) || championId <= 0) {
      return null
    }

    const cached = this._cache.get(championId)
    if (cached && cached.value.v === HEXTECH_PARSE_VERSION && Date.now() - cached.at < CACHE_TTL) {
      return cached.value
    }

    try {
      const { data } = await this._http.get(TENCENT_HEXTECH_RANK_URL(championId), {
        timeout: 10000,
        responseType: 'json'
      })
      const parsed = parseTencentHextechRank(data, championId)
      if (parsed && parsed.augments.length) {
        this._cache.set(championId, { at: Date.now(), value: parsed })
        this._scheduleSave()
        return parsed
      }
      return this._staleHextech(championId)
    } catch (error) {
      this._logger.warn(`Failed to load Tencent hextech rank for ${championId}`, error)
      return this._staleHextech(championId)
    }
  }

  private _staleHextech(championId: number): TencentHextechRank | null {
    const cached = this._cache.get(championId)
    return cached ? { ...cached.value, stale: true } : null
  }
}
