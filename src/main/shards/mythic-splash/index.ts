import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  MYTHIC_POOL_TTL,
  MYTHIC_POOL_VERSION,
  MYTHIC_SPLASH_DOMAIN,
  MYTHIC_SPLASH_KEEP,
  MYTHIC_SPLASH_NAMESPACE,
  type MythicSkin,
  prestigeToPool,
  splashEvictions
} from '@shared/haru/mythic-splash'
import { PRESTIGE_LIST_URL, parsePrestigeList } from '@shared/haru/prestige-arts'
import axios from 'axios'
import { app } from 'electron'
import { mkdir, readFile, readdir, rm, stat, unlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { AkariProtocolMain } from '../akari-protocol'
import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'

interface PoolCache {
  v?: number
  at: number
  source: 'lcu' | 'cdragon' | 'tencent'
  list: MythicSkin[]
}

/**
 * 1.6.82：新首页「臻彩轮播」数据（皮肤池 + 原画本地缓存）。
 * - 皮肤池：渲染进程连着客户端时把 LCU 筛好的列表交过来；否则 CommunityDragon，每天最多拉一次；
 * - 原画：akari://haru-splash/<skinId>，先读本地缓存，没有再下载，只留最近 6 张（断网可轮播）。
 */
@Shard(MythicSplashMain.id)
export class MythicSplashMain implements IAkariShardInitDispose {
  static id = MYTHIC_SPLASH_NAMESPACE

  private readonly _logger: AkariLogger
  private _pool: PoolCache | null = null
  private _pending: Promise<MythicSkin[]> | null = null

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain,
    private readonly _protocol: AkariProtocolMain
  ) {
    this._logger = loggerFactory.create(MythicSplashMain.id)
  }

  private get _dir() {
    return join(app.getPath('userData'), 'zhencai-splash')
  }
  private get _poolPath() {
    return join(this._dir, 'pool.json')
  }

  async onInit() {
    this._ipc.onCall(MythicSplashMain.id, 'getPool', () => this.getPool())
    this._ipc.onCall(MythicSplashMain.id, 'setLcuPool', (_, list: MythicSkin[]) =>
      this.setLcuPool(list)
    )
    this._protocol.registerDomain(MYTHIC_SPLASH_DOMAIN, (uri) => this._serve(uri))
    // 1.6.99：旧的至臻原画缓存目录不再使用
    void rm(join(app.getPath('userData'), 'mythic-splash'), { recursive: true, force: true }).catch(
      () => {}
    )
  }

  async onDispose() {
    this._protocol.unregisterDomain(MYTHIC_SPLASH_DOMAIN)
  }

  private async _readPool() {
    if (this._pool) return this._pool
    try {
      const raw = JSON.parse(await readFile(this._poolPath, 'utf-8')) as PoolCache
      if (raw?.v === MYTHIC_POOL_VERSION && Array.isArray(raw?.list) && raw.list.length)
        this._pool = raw
    } catch {
      // 没有缓存
    }
    return this._pool
  }

  private async _savePool(p: PoolCache) {
    p.v = MYTHIC_POOL_VERSION
    this._pool = p
    try {
      await mkdir(this._dir, { recursive: true })
      await writeFile(this._poolPath, JSON.stringify(p))
    } catch (e) {
      this._logger.warn('保存臻彩皮肤池失败', e)
    }
  }

  /** 1.6.99：臻彩原画只有腾讯官方列表有，客户端数据不再覆盖皮肤池（保留接口兼容） */
  async setLcuPool(_list: MythicSkin[]) {
    return 0
  }

  getPool(): Promise<MythicSkin[]> {
    if (this._pending) return this._pending
    this._pending = (async () => {
      const cached = await this._readPool()
      if (cached && Date.now() - cached.at < MYTHIC_POOL_TTL) return cached.list
      try {
        const { data } = await axios.get(PRESTIGE_LIST_URL, {
          timeout: 20000,
          responseType: 'text'
        })
        const list = prestigeToPool(parsePrestigeList(typeof data === 'string' ? data : ''))
        if (list.length) {
          await this._savePool({ at: Date.now(), source: 'tencent', list })
          return list
        }
      } catch (e) {
        this._logger.warn('读取臻彩皮肤池失败，用缓存', e)
      }
      return cached?.list ?? []
    })().finally(() => (this._pending = null))
    return this._pending
  }

  private async _serve(uri: string): Promise<Response> {
    const id = Number(String(uri).split(/[/?#]/)[0])
    if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 400 })
    const file = join(this._dir, `${id}.jpg`)
    const headers = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=86400' }
    try {
      const buf = await readFile(file)
      const now = new Date()
      void utimes(file, now, now).catch(() => {})
      return new Response(buf, { status: 200, headers })
    } catch {
      // 本地没有，下载
    }
    const pool = (await this._readPool())?.list ?? (await this.getPool())
    const skin = pool.find((s) => s.id === id)
    if (!skin) return new Response(null, { status: 404 })
    try {
      const { data } = await axios.get<ArrayBuffer>(skin.url, {
        timeout: 30000,
        responseType: 'arraybuffer'
      })
      const buf = Buffer.from(data)
      await mkdir(this._dir, { recursive: true })
      await writeFile(file, buf)
      void this._prune()
      return new Response(buf, { status: 200, headers })
    } catch (e) {
      this._logger.warn(`下载臻彩原画失败 ${id}`, e)
      return new Response(null, { status: 502 })
    }
  }

  private async _prune() {
    try {
      const names = (await readdir(this._dir)).filter((n) => /^\d+\.jpg$/.test(n))
      const files = await Promise.all(
        names.map(async (name) => ({ name, at: (await stat(join(this._dir, name))).mtimeMs }))
      )
      for (const n of splashEvictions(files, MYTHIC_SPLASH_KEEP))
        await unlink(join(this._dir, n)).catch(() => {})
    } catch {
      // 忽略
    }
  }
}
