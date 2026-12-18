import {
  AUGMENT_TIER_LABEL,
  type AugmentRankResult,
  type AugmentTierPart,
  aggregateLineupAugments,
  extractLineupAugments,
  parseZmAugmentRank,
  zmAugmentRankParams
} from '@shared/tft/augment-rank'
import {
  META_CACHE_TTL,
  META_REFRESH_EVERY,
  METATFT_COMPS_DATA_URL,
  METATFT_COMPS_STATS_URL,
  MIN_GAMES,
  MIN_TOTAL_GAMES,
  type MetaLineupsResult,
  TENCENT_VERSION_CONFIG_URL,
  type TftVersionInfo,
  ZM_PROXY_URL,
  ZM_TIER_LABEL,
  type ZmTierPart,
  parseMetaTft,
  parseRecentVersions,
  parseVersionConfig,
  parseZmGroupList,
  rankMetaLineups,
  versionChanged,
  versionKeyOf,
  zmBody,
  zmDetailParams,
  zmGroupListParams
} from '@shared/tft/meta-lineups'
import { type ZmDetail, type ZmPosition, parseZmDetail, parseZmPosition } from '@shared/tft/meta-normalize'
import type { AxiosInstance } from 'axios'
import { readFile, writeFile } from 'node:fs/promises'

/**
 * 1.6.42 高分段阵容 / 强化榜（主进程）。
 * - 掌盟接口 CORS 只放行 lol.qq.com，必须在主进程请求；
 * - 启动时 + 每 6 小时刷新；磁盘缓存 24 小时，失败沿用缓存；
 * - 每 30 分钟查一次版本（掌盟 tft_recent_versions + 腾讯 versionconfig.json），
 *   版本 / 赛季变化 → 清空阵容、详情、强化缓存并立即重新获取，同时通知渲染进程重下棋子 / 装备表。
 */

interface Cached<T> {
  at: number
  value: T
}

interface DiskCache {
  versionKey?: string
  meta?: Cached<MetaLineupsResult>
  details?: Record<string, Cached<{ detail: ZmDetail | null; position: ZmPosition | null }>>
  augments?: Partial<Record<AugmentTierPart, Cached<AugmentRankResult>>>
}

export interface TftMetaDetail {
  detail: ZmDetail | null
  position: ZmPosition | null
  fetchedAt: number
  fromCache?: boolean
  error?: string
}

type Logger = { info: (...a: any[]) => void; warn: (...a: any[]) => void }

const VERSION_CHECK_EVERY = 30 * 60_000
const DETAIL_CACHE_MAX = 80
/** 强化汇总最多查多少套阵容的详情 */
const AUGMENT_LINEUPS_MAX = 40

export class TftMetaService {
  private _cache: DiskCache = {}
  private _saveTimer: NodeJS.Timeout | null = null
  private _timers: NodeJS.Timeout[] = []
  private _metaPending: Promise<MetaLineupsResult | null> | null = null
  private _augPending = new Map<AugmentTierPart, Promise<AugmentRankResult | null>>()
  private _detailPending = new Map<string, Promise<TftMetaDetail>>()
  private _version: Partial<TftVersionInfo> = {}

  constructor(
    private readonly _logger: Logger,
    /** 掌盟专用 axios 实例（zm-http.ts，带重试） */
    private readonly _http: AxiosInstance,
    private readonly _cachePath: string,
    /** 阵容数据更新 / 版本变化时通知渲染进程 */
    private readonly _notify: (e: { kind: 'meta' | 'version'; versionKey: string; result?: MetaLineupsResult }) => void
  ) {}

  get versionKey() {
    return this._cache.versionKey ?? ''
  }

  async init() {
    try {
      this._cache = JSON.parse(await readFile(this._cachePath, 'utf-8')) ?? {}
    } catch {
      this._cache = {}
    }
    // 启动稍后再拉，别和客户端连接抢网络
    this._timers.push(
      setTimeout(() => void this._startupRefresh(), 4000),
      setInterval(() => void this.getMeta(true).catch(() => null), META_REFRESH_EVERY),
      setInterval(() => void this.checkVersion().catch(() => null), VERSION_CHECK_EVERY)
    )
    for (const t of this._timers) t.unref?.()
  }

  dispose() {
    for (const t of this._timers) clearTimeout(t as any)
    this._timers = []
    if (this._saveTimer) clearTimeout(this._saveTimer)
  }

  private async _startupRefresh() {
    await this.checkVersion().catch(() => null)
    const m = this._cache.meta
    // 启动时：缓存超过 6 小时就重新拿（版本变了 checkVersion 已经拿过）
    if (!m || Date.now() - m.at > META_REFRESH_EVERY) await this.getMeta(true).catch(() => null)
  }

  private _scheduleSave() {
    if (this._saveTimer) return
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null
      const details = Object.entries(this._cache.details ?? {})
        .sort((a, b) => b[1].at - a[1].at)
        .slice(0, DETAIL_CACHE_MAX)
      this._cache.details = Object.fromEntries(details)
      writeFile(this._cachePath, JSON.stringify(this._cache)).catch((e) =>
        this._logger.warn('Failed to save TFT meta cache', e)
      )
    }, 2000)
  }

  private async _zm(alias: string, params: Record<string, string>, timeout = 20000) {
    const { data } = await this._http.post(ZM_PROXY_URL, zmBody(alias, params), {
      timeout,
      headers: { 'Content-Type': 'application/json', Referer: 'https://lol.qq.com/' },
      responseType: 'json'
    })
    return data
  }

  // ------------------------------------------------------------ 版本

  /** 查版本 / 赛季；变化时清缓存并立即重新获取。返回当前版本键 */
  async checkVersion(): Promise<string> {
    const [zm, vc] = await Promise.allSettled([
      this._zm('tft_recent_versions', { env: '0' }, 15000),
      this._http.get(`${TENCENT_VERSION_CONFIG_URL}?_=${Date.now()}`, { timeout: 15000, responseType: 'json' })
    ])
    const next: Partial<TftVersionInfo> = { ...this._version }
    if (zm.status === 'fulfilled') next.zmVersion = parseRecentVersions(zm.value) || next.zmVersion
    if (vc.status === 'fulfilled') Object.assign(next, parseVersionConfig(vc.value.data))
    this._version = next
    const key = versionKeyOf(next)
    const prev = this._cache.versionKey
    if (!prev) {
      this._cache.versionKey = key
      this._scheduleSave()
    } else if (versionChanged(prev, key)) {
      this._logger.info(`TFT version changed ${prev} → ${key}: purging lineup / augment / detail caches`)
      this._cache = { versionKey: key }
      this._scheduleSave()
      this._notify({ kind: 'version', versionKey: key })
      await this.getMeta(true).catch(() => null)
    } else if (key !== prev && !key.includes('?')) {
      this._cache.versionKey = key
      this._scheduleSave()
    }
    return this._cache.versionKey ?? key
  }

  // ------------------------------------------------------------ 高分段阵容

  getMeta(force = false): Promise<MetaLineupsResult | null> {
    const c = this._cache.meta
    if (!force && c && Date.now() - c.at < META_REFRESH_EVERY) return Promise.resolve(c.value)
    if (!this._metaPending) {
      this._metaPending = this._loadMeta().finally(() => (this._metaPending = null))
    }
    return this._metaPending
  }

  private async _loadMeta(): Promise<MetaLineupsResult | null> {
    const errors: string[] = []
    // 1. 掌盟：大师以上，样本不够退钻石以上
    for (const tier of ['0', '1'] as ZmTierPart[]) {
      try {
        const [v, d] = await Promise.all([
          this._zm('tft_lineup_group_list', zmGroupListParams(tier, 'v'), 30000),
          this._zm('tft_lineup_group_list', zmGroupListParams(tier, 'd'), 30000).catch(() => null)
        ])
        const pv = parseZmGroupList(v)
        if (!pv || !pv.groups.length) {
          errors.push(`掌盟${ZM_TIER_LABEL[tier]}：${v?.msg || v?.err_msg || '无数据'}`)
          continue
        }
        if (tier === '0' && pv.totalGames < MIN_TOTAL_GAMES) {
          errors.push(`掌盟大师以上样本 ${pv.totalGames} 场，不足 ${MIN_TOTAL_GAMES}`)
          continue
        }
        const pd = d ? parseZmGroupList(d) : null
        const result: MetaLineupsResult = {
          source: 'zm',
          sourceLabel: '国服掌盟',
          tierPart: tier,
          tierLabel: ZM_TIER_LABEL[tier],
          statDate: pv.statDate,
          period: pv.period,
          sample: pv.totalGames,
          fetchedAt: Date.now(),
          lineups: rankMetaLineups(pv.groups, pd?.groups ?? null, { minGames: MIN_GAMES[tier], tier }),
          ...(pd?.statDate ? { trendDate: pd.statDate } : {}),
          versionKey: this.versionKey
        }
        if (result.lineups.length) return this._setMeta(result)
        errors.push(`掌盟${ZM_TIER_LABEL[tier]}：没有达到最低场次的阵容`)
      } catch (e: any) {
        errors.push(`掌盟${ZM_TIER_LABEL[tier]}：${e?.message ?? e}`)
      }
    }
    // 2. MetaTFT 外服 Master+
    try {
      const [cd, cs] = await Promise.all([
        this._http.get(METATFT_COMPS_DATA_URL, { timeout: 30000, responseType: 'json' }),
        this._http.get(METATFT_COMPS_STATS_URL, { timeout: 30000, responseType: 'json' })
      ])
      const p = parseMetaTft(cd.data, cs.data)
      if (p?.groups.length) {
        return this._setMeta({
          source: 'metatft',
          sourceLabel: '外服高分段 MetaTFT',
          tierPart: 'master+',
          tierLabel: '大师以上（外服，版本可能领先国服）',
          statDate: p.statDate,
          period: p.period,
          sample: p.totalGames,
          fetchedAt: Date.now(),
          lineups: rankMetaLineups(p.groups, null, { minGames: MIN_GAMES['0'] }),
          versionKey: this.versionKey,
          error: errors.join('；')
        })
      }
      errors.push('MetaTFT：无数据')
    } catch (e: any) {
      errors.push(`MetaTFT：${e?.message ?? e}`)
    }
    this._logger.warn(`TFT meta lineups unavailable: ${errors.join('; ')}`)
    // 3. 都失败：沿用缓存（24 小时内的才算有效，更旧的也给，但界面会标黄）
    const c = this._cache.meta
    if (c) return { ...c.value, fromCache: true, error: errors.join('；') }
    return null
  }

  private _setMeta(r: MetaLineupsResult) {
    this._cache.meta = { at: r.fetchedAt, value: r }
    this._scheduleSave()
    this._notify({ kind: 'meta', versionKey: this.versionKey, result: r })
    return r
  }

  /** 已缓存的数据（渲染进程启动秒开用；不发请求） */
  peekMeta(): MetaLineupsResult | null {
    const c = this._cache.meta
    if (!c) return null
    return Date.now() - c.at > META_CACHE_TTL ? { ...c.value, fromCache: true } : c.value
  }

  // ------------------------------------------------------------ 详情（等级 / 装备 / 站位）

  getDetail(key: string, params: Record<string, string>): Promise<TftMetaDetail> {
    const c = this._cache.details?.[key]
    if (c && Date.now() - c.at < META_CACHE_TTL) return Promise.resolve({ ...c.value, fetchedAt: c.at })
    let p = this._detailPending.get(key)
    if (!p) {
      p = this._loadDetail(key, params).finally(() => this._detailPending.delete(key))
      this._detailPending.set(key, p)
    }
    return p
  }

  private async _loadDetail(key: string, params: Record<string, string>): Promise<TftMetaDetail> {
    const [d, pos] = await Promise.allSettled([
      this._zm('tft_lineup_all_detail', params, 30000),
      // 站位响应 300KB+，掌盟算得慢
      this._zm('tft_lineup_position', params, 90000)
    ])
    const detail = d.status === 'fulfilled' ? parseZmDetail(d.value) : null
    const position = pos.status === 'fulfilled' ? parseZmPosition(pos.value) : null
    if (detail || position) {
      const value = { detail, position }
      this._cache.details = { ...this._cache.details, [key]: { at: Date.now(), value } }
      this._scheduleSave()
      return { ...value, fetchedAt: Date.now() }
    }
    const c = this._cache.details?.[key]
    const err = [d, pos]
      .map((x) => (x.status === 'rejected' ? String(x.reason?.message ?? x.reason) : ''))
      .filter(Boolean)
      .join('；')
    if (c) return { ...c.value, fetchedAt: c.at, fromCache: true, error: err }
    return { detail: null, position: null, fetchedAt: Date.now(), error: err || '掌盟没有返回详情' }
  }

  // ------------------------------------------------------------ 强化榜（只给主窗口）

  getAugmentRank(tier: AugmentTierPart, force = false): Promise<AugmentRankResult | null> {
    const c = this._cache.augments?.[tier]
    if (!force && c && Date.now() - c.at < META_REFRESH_EVERY) return Promise.resolve(c.value)
    let p = this._augPending.get(tier)
    if (!p) {
      p = this._loadAugments(tier).finally(() => this._augPending.delete(tier))
      this._augPending.set(tier, p)
    }
    return p
  }

  private async _loadAugments(tier: AugmentTierPart): Promise<AugmentRankResult | null> {
    let primaryError = ''
    // 1. 掌盟强化榜（需要登录态，未登录 result 101；放开时自动用上）
    try {
      const raw = await this._zm('tft_augment_rank', zmAugmentRankParams(tier, this._version.zmVersion ?? ''), 20000)
      const r = parseZmAugmentRank(raw)
      if (r.rows.length) {
        return this._setAug(tier, {
          source: 'zm-augment-rank',
          sourceLabel: '国服掌盟强化榜',
          tierPart: tier,
          tierLabel: AUGMENT_TIER_LABEL[tier],
          statDate: new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10),
          period: this._version.zmVersion ?? '',
          sample: r.rows.reduce((a, b) => Math.max(a, b.games), 0),
          fetchedAt: Date.now(),
          rows: r.rows
        })
      }
      primaryError = r.error ?? '无数据'
    } catch (e: any) {
      primaryError = e?.message ?? String(e)
    }
    // 2. 掌盟阵容详情里的强化汇总
    try {
      const v = await this._zm('tft_lineup_group_list', zmGroupListParams(tier, 'v'), 30000)
      const pv = parseZmGroupList(v)
      if (!pv?.groups.length) throw new Error(v?.msg || '阵容列表为空')
      const top = [...pv.groups].sort((a, b) => b.stats.games - a.stats.games).slice(0, AUGMENT_LINEUPS_MAX)
      const per: { games: number; augments: ReturnType<typeof extractLineupAugments> }[] = []
      let statDate = pv.statDate
      for (let i = 0; i < top.length; i += 4) {
        const batch = await Promise.allSettled(
          top.slice(i, i + 4).map((g) => this._zm('tft_lineup_all_detail', zmDetailParams(g, tier), 30000))
        )
        batch.forEach((b, j) => {
          if (b.status !== 'fulfilled') return
          const d = String(b.value?.data?.dtstatdate ?? '')
          if (/^\d{8}$/.test(d)) statDate = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`
          per.push({ games: top[i + j].stats.games, augments: extractLineupAugments(b.value) })
        })
      }
      const agg = aggregateLineupAugments(per)
      if (!agg.rows.length) throw new Error('阵容详情里没有强化数据')
      return this._setAug(tier, {
        source: 'zm-lineup-aggregate',
        sourceLabel: '国服掌盟 · 热门阵容内强化汇总',
        tierPart: tier,
        tierLabel: AUGMENT_TIER_LABEL[tier],
        statDate,
        period: pv.period,
        sample: agg.sample,
        fetchedAt: Date.now(),
        rows: agg.rows,
        note: `掌盟强化榜需要登录，暂用 ${per.length} 套热门阵容详情里的强化（每套只给均名最好的几个）按场次加权；没有前四率 / 吃鸡率，只能看出「这些阵容里谁拿了名次好」。`,
        primaryError
      })
    } catch (e: any) {
      const c = this._cache.augments?.[tier]
      const error = `${primaryError ? `强化榜：${primaryError}；` : ''}汇总：${e?.message ?? e}`
      this._logger.warn(`TFT augment rank unavailable: ${error}`)
      if (c) return { ...c.value, fromCache: true, error }
      return null
    }
  }

  private _setAug(tier: AugmentTierPart, r: AugmentRankResult) {
    this._cache.augments = { ...this._cache.augments, [tier]: { at: r.fetchedAt, value: r } }
    this._scheduleSave()
    return r
  }
}
