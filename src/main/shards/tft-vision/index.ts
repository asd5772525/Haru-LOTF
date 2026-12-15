import { IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  TFT_VISION_NAMESPACE,
  VISION_NONE,
  type VisionItem,
  type VisionStatus,
  dHash,
  findHealthBars,
  hamming,
  meanLuma,
  safeDirName,
  shopCardRects,
  shopVisible,
  titleBarOffset,
  unitCropRect
} from '@shared/haru/vision'
import { BrowserWindow, type NativeImage, app, desktopCapturer, shell } from 'electron'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { AkariIpcMain } from '../ipc'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { WindowManagerMain } from '../window-manager'

const CAPTURE_INTERVAL = 3000
/** 窗口标题里带这些字的当作云顶窗口 */
const WINDOW_NAME_RE = /云顶|teamfight|\btft\b|^tft/i
/** 自己的窗口标题不要误认 */
const OWN_NAME_RE = /haru|akari/i
/** 最近保存过的指纹，太像的不重复保存 */
const RECENT_HASHES = 400
const UNIT_DUP_DISTANCE = 6
const SHOP_DUP_DISTANCE = 4
/** 商店名字条和已标注的差这么多以内就自动认 */
const SHOP_SUGGEST_DISTANCE = 6
/** 收件箱上限，满了就不再采集 */
const INBOX_LIMIT = 6000

interface Config {
  collect: boolean
  /** 用户手动指定的云顶窗口标题 */
  windowName?: string
}

interface ShopRef {
  hash: string
  chessId: string
}

/**
 * 云顶读屏采集（1.6.27 第一步）：
 * 开启后，云顶客户端运行时每 3 秒截一次云顶窗口，按血条把棋子裁出来、把商店五张卡裁出来，
 * 存进收件箱（userData/haru-vision/inbox），在「云顶 → 工具资料 → 识别训练」里标注，
 * 标注好的放进 dataset/<类别>/，用来训练识别模型。只截图，不点击、不读内存。
 */
@Shard(TftVisionMain.id)
export class TftVisionMain implements IAkariShardInitDispose {
  static id = TFT_VISION_NAMESPACE

  private readonly _logger: AkariLogger
  private _timer: NodeJS.Timeout | null = null
  private _busy = false
  private _config: Config = { collect: false }
  private _recentUnit: string[] = []
  private _recentShop: string[] = []
  private _shopRefs: ShopRef[] = []
  private _suggestions: Record<string, string> = {}
  private _counter = 0
  /** 没找到窗口时降低频率 */
  private _missUntil = 0
  private readonly _status = {
    windowName: null as string | null,
    seenWindows: [] as string[],
    lastCaptureAt: null as number | null,
    lastBars: 0,
    error: null as string | null
  }

  constructor(
    private readonly _ipc: AkariIpcMain,
    loggerFactory: LoggerFactoryMain,
    private readonly _windowManager: WindowManagerMain
  ) {
    this._logger = loggerFactory.create(TftVisionMain.id)
  }

  private get _root() {
    return path.join(app.getPath('userData'), 'haru-vision')
  }
  private _dir(...p: string[]) {
    return path.join(this._root, ...p)
  }

  async onInit() {
    await this._load()
    this._ipc.onCall(TftVisionMain.id, 'getStatus', () => this.getStatus())
    this._ipc.onCall(TftVisionMain.id, 'setCollect', (_e, on: boolean) => this.setCollect(on))
    this._ipc.onCall(TftVisionMain.id, 'listInbox', (_e, kind: 'unit' | 'shop', limit: number) =>
      this.listInbox(kind, limit)
    )
    this._ipc.onCall(
      TftVisionMain.id,
      'label',
      (_e, kind: 'unit' | 'shop', files: string[], chessId: string, name: string) =>
        this.label(kind, files, chessId, name)
    )
    this._ipc.onCall(TftVisionMain.id, 'remove', (_e, kind: 'unit' | 'shop', files: string[]) =>
      this.remove(kind, files)
    )
    this._ipc.onCall(TftVisionMain.id, 'captureNow', () => this.captureFullFrame())
    this._ipc.onCall(TftVisionMain.id, 'setWindowName', (_e, name: string | null) =>
      this.setWindowName(name)
    )
    this._ipc.onCall(TftVisionMain.id, 'openFolder', () => shell.openPath(this._root))

    this._timer = setInterval(() => void this._tick(), CAPTURE_INTERVAL)
  }

  async onDispose() {
    if (this._timer) clearInterval(this._timer)
  }

  private async _load() {
    for (const d of ['inbox/unit', 'inbox/shop', 'dataset/unit', 'dataset/shop', 'frames']) {
      await mkdir(this._dir(d), { recursive: true }).catch(() => {})
    }
    try {
      this._config = { ...this._config, ...JSON.parse(await readFile(this._dir('config.json'), 'utf-8')) }
    } catch {
      // 第一次用
    }
    try {
      this._shopRefs = JSON.parse(await readFile(this._dir('shop-refs.json'), 'utf-8'))
    } catch {
      this._shopRefs = []
    }
    try {
      this._suggestions = JSON.parse(await readFile(this._dir('inbox', 'suggestions.json'), 'utf-8'))
    } catch {
      this._suggestions = {}
    }
  }

  private async _saveJson(file: string, data: unknown) {
    await writeFile(this._dir(file), JSON.stringify(data), 'utf-8').catch((e) =>
      this._logger.warn(`write ${file} failed: ${e?.message}`)
    )
  }

  async setCollect(on: boolean) {
    this._config.collect = !!on
    await this._saveJson('config.json', this._config)
    this._logger.info(`vision collect: ${on}`)
    return this.getStatus()
  }

  async setWindowName(name: string | null) {
    this._config.windowName = name?.trim() || undefined
    this._missUntil = 0
    await this._saveJson('config.json', this._config)
    this._logger.info(`vision window name: ${this._config.windowName ?? '(auto)'}`)
    return this.getStatus()
  }

  private async _count(dir: string, recursive = false): Promise<number> {
    try {
      const entries = await readdir(this._dir(dir), { withFileTypes: true })
      let n = 0
      for (const e of entries) {
        if (e.isFile() && e.name.endsWith('.png')) n++
        else if (recursive && e.isDirectory()) n += await this._count(path.join(dir, e.name))
      }
      return n
    } catch {
      return 0
    }
  }

  async getStatus(): Promise<VisionStatus> {
    return {
      collecting: this._config.collect,
      tftRunning: this._windowManager.state.tftClientRunning,
      windowName: this._status.windowName,
      pinnedWindowName: this._config.windowName ?? null,
      seenWindows: this._status.seenWindows,
      lastCaptureAt: this._status.lastCaptureAt,
      lastBars: this._status.lastBars,
      inboxUnits: await this._count('inbox/unit'),
      inboxShop: await this._count('inbox/shop'),
      labeledUnits: await this._count('dataset/unit', true),
      labeledShop: await this._count('dataset/shop', true),
      dataDir: this._root,
      error: this._status.error
    }
  }

  // ---------------------------------------------------------------------------
  // 截图

  private async _grab(): Promise<NativeImage | null> {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: 1920, height: 1200 },
      fetchWindowIcons: false
    })
    const ownIds = new Set(
      BrowserWindow.getAllWindows()
        .filter((w) => !w.isDestroyed())
        .map((w) => w.getMediaSourceId())
    )
    const others = sources.filter((s) => !ownIds.has(s.id) && s.name.trim())
    this._status.seenWindows = [...new Set(others.map((s) => s.name.trim()))].slice(0, 40)
    const pinned = this._config.windowName
    const src = pinned
      ? (others.find((s) => s.name.trim() === pinned) ?? others.find((s) => s.name.includes(pinned)))
      : others.find((s) => WINDOW_NAME_RE.test(s.name.trim()) && !OWN_NAME_RE.test(s.name))
    this._status.windowName = src?.name ?? null
    if (!src || src.thumbnail.isEmpty()) return null
    let img = src.thumbnail
    const { width, height } = img.getSize()
    const off = titleBarOffset(width, height)
    if (off) img = img.crop({ x: 0, y: off, width, height: height - off })
    return img
  }

  private async _tick() {
    if (this._busy || !this._config.collect) return
    if (process.platform !== 'win32') return
    // 用户手动开了采集就一直找窗口（不依赖进程检测）；找不到时每 15 秒找一次
    if (Date.now() < this._missUntil) return
    this._busy = true
    try {
      const img = await this._grab()
      if (!img) {
        this._missUntil = Date.now() + 15_000
        return
      }
      this._status.lastCaptureAt = Date.now()
      this._status.error = null
      await this._collect(img)
    } catch (e: any) {
      this._status.error = e?.message ?? String(e)
      this._logger.warn(`vision capture failed: ${this._status.error}`)
    } finally {
      this._busy = false
    }
  }

  private _name(prefix: string) {
    this._counter = (this._counter + 1) % 1000
    return `${prefix}-${Date.now()}-${String(this._counter).padStart(3, '0')}.png`
  }

  private async _collect(img: NativeImage) {
    const { width, height } = img.getSize()
    if (width < 800) return
    const bgra = new Uint8Array(img.toBitmap())
    if (meanLuma(bgra, width, { x: 0, y: 0, width, height: height - 1 }) < 4) {
      this._status.error = '截到的云顶画面是全黑的（系统截不到这个窗口）'
      return
    }
    if ((await this._count('inbox/unit')) + (await this._count('inbox/shop')) > INBOX_LIMIT) {
      this._status.error = '收件箱满了，先标注或删除一些'
      return
    }

    // 棋子
    const bars = findHealthBars(bgra, width, height)
    this._status.lastBars = bars.length
    if (bars.length > 0 && bars.length <= 30) {
      for (const bar of bars) {
        const r = unitCropRect(bar, width, height)
        const h = dHash(bgra, width, r)
        if (this._recentUnit.some((x) => hamming(x, h) <= UNIT_DUP_DISTANCE)) continue
        this._recentUnit.push(h)
        if (this._recentUnit.length > RECENT_HASHES) this._recentUnit.shift()
        const png = img.crop(r).resize({ width: 100, height: 110, quality: 'best' }).toPNG()
        await writeFile(this._dir('inbox/unit', this._name(bar.color)), png)
      }
    }

    // 商店（只有自己的商店展开时）
    if (shopVisible(bgra, width, height)) {
      let changed = false
      for (const { card, name } of shopCardRects(width, height)) {
        if (meanLuma(bgra, width, card) < 25) continue // 空格（买走了）
        const h = dHash(bgra, width, name)
        if (this._recentShop.some((x) => hamming(x, h) <= SHOP_DUP_DISTANCE)) continue
        this._recentShop.push(h)
        if (this._recentShop.length > RECENT_HASHES) this._recentShop.shift()
        const file = this._name('s')
        const png = img.crop(card).resize({ width: 186, height: 142, quality: 'best' }).toPNG()
        await writeFile(this._dir('inbox/shop', file), png)
        await writeFile(this._dir('inbox/shop', file.replace(/\.png$/, '.hash')), h)
        const ref = this._bestShopRef(h)
        if (ref) {
          this._suggestions[file] = ref
          changed = true
        }
      }
      if (changed) await this._saveJson('inbox/suggestions.json', this._suggestions)
    }
  }

  private _bestShopRef(h: string) {
    let best: ShopRef | null = null
    let bestD = 65
    for (const r of this._shopRefs) {
      const d = hamming(r.hash, h)
      if (d < bestD) {
        bestD = d
        best = r
      }
    }
    return best && bestD <= SHOP_SUGGEST_DISTANCE ? best.chessId : null
  }

  /** 保存一张完整截图（排查用），返回文件路径 */
  async captureFullFrame() {
    this._missUntil = 0
    const img = await this._grab()
    if (!img) {
      return { ok: false, message: this._status.windowName ? '截图为空' : '没找到云顶窗口' }
    }
    const file = this._dir('frames', `frame-${Date.now()}.png`)
    await writeFile(file, img.toPNG())
    const { width, height } = img.getSize()
    const bars = findHealthBars(new Uint8Array(img.toBitmap()), width, height)
    return { ok: true, message: `已保存 ${width}×${height}，找到 ${bars.length} 个血条`, file }
  }

  // ---------------------------------------------------------------------------
  // 标注

  async listInbox(kind: 'unit' | 'shop', limit = 60): Promise<VisionItem[]> {
    const dir = this._dir('inbox', kind)
    let files: string[] = []
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith('.png')).sort()
    } catch {
      return []
    }
    const out: VisionItem[] = []
    for (const file of files.slice(0, Math.max(1, Math.min(limit, 200)))) {
      try {
        const buf = await readFile(path.join(dir, file))
        out.push({
          kind,
          file,
          dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
          suggestion: kind === 'shop' ? this._suggestions[file] : undefined
        })
      } catch {
        // 刚被删
      }
    }
    return out
  }

  private _safeFile(f: string) {
    return path.basename(f) === f && /^[\w.-]+\.png$/.test(f)
  }

  async label(kind: 'unit' | 'shop', files: string[], chessId: string, name: string) {
    const cls = chessId === VISION_NONE ? VISION_NONE : `${safeDirName(chessId)}_${safeDirName(name)}`
    const target = this._dir('dataset', kind, cls)
    await mkdir(target, { recursive: true })
    let moved = 0
    for (const f of files) {
      if (!this._safeFile(f)) continue
      const from = this._dir('inbox', kind, f)
      try {
        if (kind === 'shop' && chessId !== VISION_NONE) {
          const hash = await readFile(from.replace(/\.png$/, '.hash'), 'utf-8').catch(() => '')
          if (hash && !this._shopRefs.some((r) => r.hash === hash)) {
            this._shopRefs.push({ hash, chessId })
          }
        }
        await rename(from, path.join(target, f))
        await rm(from.replace(/\.png$/, '.hash'), { force: true })
        delete this._suggestions[f]
        moved++
      } catch (e: any) {
        this._logger.warn(`label ${f} failed: ${e?.message}`)
      }
    }
    if (kind === 'shop') await this._saveJson('shop-refs.json', this._shopRefs)
    await this._saveJson('inbox/suggestions.json', this._suggestions)
    return moved
  }

  async remove(kind: 'unit' | 'shop', files: string[]) {
    let n = 0
    for (const f of files) {
      if (!this._safeFile(f)) continue
      const p = this._dir('inbox', kind, f)
      await rm(p, { force: true })
      await rm(p.replace(/\.png$/, '.hash'), { force: true })
      delete this._suggestions[f]
      n++
    }
    await this._saveJson('inbox/suggestions.json', this._suggestions)
    return n
  }
}
