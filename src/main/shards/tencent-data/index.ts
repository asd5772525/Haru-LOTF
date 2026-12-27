import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import { PRESTIGE_LIST_URL, type PrestigeArt, parsePrestigeList } from '@shared/haru/prestige-arts'
import {
  type AramHeroRank,
  TENCENT_ARAM_HERO_RANK_URL,
  parseAramHeroRank,
  recentStatDates
} from '@shared/tencent/aram-hero-rank'
import {
  HEX_HERO_AUGMENTS_URL,
  HEX_HERO_RANK_URL,
  ZM_VERSION_LIST_URL,
  parseHexHeroAugments,
  parseHexHeroRank,
  parseVersionNames
} from '@shared/tencent/hex-station'
import {
  HEXTECH_PARSE_VERSION,
  TENCENT_DATA_NAMESPACE,
  TENCENT_HEXTECH_RANK_URL,
  type TencentHextechRank,
  mergeHexAugments,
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
    this._ipc.onCall(TencentDataMain.id, 'getTftMeta', (_, force?: boolean) =>
      meta.getMeta(!!force)
    )
    this._ipc.onCall(TencentDataMain.id, 'peekTftMeta', () => meta.peekMeta())
    this._ipc.onCall(
      TencentDataMain.id,
      'getTftMetaDetail',
      (_, key: string, params: Record<string, string>) => meta.getDetail(String(key), params ?? {})
    )
    this._ipc.onCall(TencentDataMain.id, 'getTftAugmentRank', (_, tier: string, force?: boolean) =>
      meta.getAugmentRank(
        (['0', '1', '255'].includes(tier) ? tier : '0') as '0' | '1' | '255',
        !!force
      )
    )
    this._ipc.onCall(TencentDataMain.id, 'checkTftVersion', () => meta.checkVersion())

    this._ipc.onCall(TencentDataMain.id, 'getHextechAugmentRank', (_, championId: number) =>
      this.getHextechAugmentRank(championId)
    )
    this._ipc.onCall(TencentDataMain.id, 'getAramHeroRank', () => this.getAramHeroRank())
    this._ipc.onCall(TencentDataMain.id, 'getPrestigeArts', () => this.getPrestigeArts())
  }

  // 1.6.67：指挥台背景用的女英雄臻彩原画列表（官方臻彩藏品 CMS），内存缓存 12 小时
  private _prestige: { at: number; list: PrestigeArt[] } | null = null
  private _prestigePending: Promise<PrestigeArt[]> | null = null

  getPrestigeArts(): Promise<PrestigeArt[]> {
    if (this._prestige && Date.now() - this._prestige.at < 12 * 3600_000) {
      return Promise.resolve(this._prestige.list)
    }
    if (this._prestigePending) return this._prestigePending
    this._prestigePending = (async () => {
      try {
        const { data } = await this._http.get(PRESTIGE_LIST_URL, {
          timeout: 15000,
          responseType: 'text'
        })
        const list = parsePrestigeList(typeof data === 'string' ? data : '')
        if (list.length) this._prestige = { at: Date.now(), list }
        return list.length ? list : (this._prestige?.list ?? [])
      } catch (e) {
        this._logger.warn('读取臻彩列表失败', e)
        return this._prestige?.list ?? []
      } finally {
        this._prestigePending = null
      }
    })()
    return this._prestigePending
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

  /** 1.6.57：掌盟版本数据用哪个版本——最近 3 个版本里第一个有英雄榜的；6 小时重查 */
  private _hexPatch: { at: number; patch: string | null } | null = null
  private _hexPatchPending: Promise<string | null> | null = null

  private _resolveHexPatch(): Promise<string | null> {
    if (
      this._hexPatch &&
      Date.now() - this._hexPatch.at < (this._hexPatch.patch ? 6 * 3600e3 : 10 * 60e3)
    ) {
      return Promise.resolve(this._hexPatch.patch)
    }
    if (!this._hexPatchPending) {
      this._hexPatchPending = (async () => {
        let patch: string | null = null
        try {
          const { data } = await this._http.get(ZM_VERSION_LIST_URL, {
            timeout: 10000,
            responseType: 'json'
          })
          for (const name of parseVersionNames(data).slice(0, 3)) {
            const { data: rank } = await this._http.get(HEX_HERO_RANK_URL(name), {
              timeout: 10000,
              responseType: 'json'
            })
            const parsed = parseHexHeroRank(rank)
            if (parsed) {
              patch = name
              this._hexHeroRank = { patch: name, value: parsed }
              break
            }
          }
        } catch (error) {
          this._logger.warn('Failed to resolve hex_station patch', error)
        }
        this._hexPatch = { at: Date.now(), patch }
        return patch
      })().finally(() => {
        this._hexPatchPending = null
      })
    }
    return this._hexPatchPending
  }

  private _hexHeroRank: {
    patch: string
    value: NonNullable<ReturnType<typeof parseHexHeroRank>>
  } | null = null

  /** 1.6.57：先用掌盟版本英雄榜（按版本、带胜率），拿不到再走日榜 */
  private async _loadHexHeroRank(): Promise<AramHeroRank | null> {
    const patch = await this._resolveHexPatch()
    if (!patch) return null
    let value = this._hexHeroRank?.patch === patch ? this._hexHeroRank.value : null
    if (!value) {
      try {
        const { data } = await this._http.get(HEX_HERO_RANK_URL(patch), {
          timeout: 15000,
          responseType: 'json'
        })
        value = parseHexHeroRank(data)
        if (value) this._hexHeroRank = { patch, value }
      } catch (error) {
        this._logger.warn('Failed to load hex_station hero rank', error)
      }
    }
    if (!value) return null
    return {
      statDate: value.statDate ?? '',
      patch,
      heroes: value.heroes.map((h) => ({
        championId: h.championId,
        rank: h.rank,
        winRate: h.winRate,
        pickRate: h.pickRate
      }))
    }
  }

  private async _loadAramHeroRank(): Promise<AramHeroRank | null> {
    const fromHex = await this._loadHexHeroRank().catch(() => null)
    if (fromHex && fromHex.heroes.length) {
      this._heroRankCache = { at: Date.now(), value: fromHex }
      this._scheduleSave()
      return fromHex
    }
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
      // 1.6.57：日榜（选取率、出装）和版本数据（胜率、提升）并行取，版本数据失败不影响日榜
      const [base, hex] = await Promise.all([
        this._http
          .get(TENCENT_HEXTECH_RANK_URL(championId), { timeout: 10000, responseType: 'json' })
          .then(({ data }) => parseTencentHextechRank(data, championId))
          .catch((error) => {
            this._logger.warn(`Failed to load Tencent hextech rank for ${championId}`, error)
            return null
          }),
        this._loadHexHeroAugments(championId)
      ])
      const parsed = mergeHexAugments(
        base && base.augments.length ? base : null,
        hex?.value ?? null,
        championId,
        hex?.patch
      )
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

  private async _loadHexHeroAugments(championId: number) {
    try {
      const patch = await this._resolveHexPatch()
      if (!patch) return null
      const { data } = await this._http.get(HEX_HERO_AUGMENTS_URL(patch, championId), {
        timeout: 10000,
        responseType: 'json'
      })
      const value = parseHexHeroAugments(data)
      return value ? { patch, value } : null
    } catch (error) {
      this._logger.warn(`Failed to load hex_station augments for ${championId}`, error)
      return null
    }
  }

  private _staleHextech(championId: number): TencentHextechRank | null {
    const cached = this._cache.get(championId)
    return cached ? { ...cached.value, stale: true } : null
  }
}
