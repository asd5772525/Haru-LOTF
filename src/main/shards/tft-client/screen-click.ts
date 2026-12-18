/**
 * 云顶「画面点击兜底」的 Windows 部分（1.6.37，1.6.41 加严窗口核对 + 截图隐私）
 *
 * - 找窗口 / 截图 / 点击：1.6.43 起在原生模块 native/win32-x64（akari-tools-win64.node 的
 *   findTftWindow / verifyTftWindow / grabTftRegion / clickTftWindow，C++ + N-API，跑在线程池里）；
 *   不再常驻 PowerShell（以前是 ExecutionPolicy Bypass + base64 C# + Add-Type）。原生调用切到
 *   Per-Monitor DPI Aware v2，坐标都是物理像素。预编译的 .node 太旧、没有这些函数时整个兜底自动停用。
 * - 1.6.41 窗口核对（思路参考 AotoWR2/TFT-Auto-Accept v1.1，MIT，未复制代码）：进程名 + 可执行文件路径 +
 *   Authenticode 签名（Riot / 腾讯）+ 窗口类 UnrealWindow + 顶层无所有者 / 可见 / 未 cloaked + 尺寸和宽高比 +
 *   候选唯一（见 shared/haru/tft-window-guard.ts）；截图前后、点击前、按下鼠标前都核对还是同一个窗口、没挪动。
 * - 1.6.41 截图隐私：只截「确认框该在的区域」（约占窗口 1/4），不再截整窗 / 整屏；
 *   顺序：PrintWindow 只渲染云顶这个窗口 → （云顶在前台且这块没被挡住时）从屏幕拷这一块 →
 *   最后才用 Electron 窗口缩略图（会给所有窗口生成缩略图，拿到后只留云顶那张的识别区域，其余立即丢弃）。
 *   截图只在内存里，用完即丢；基准画面在对局开始 / 退出时清掉，最多留 10 分钟。
 *   只有打开「保存未识别的画面（诊断）」时，才把没认出按钮的识别区域存成一张图片（覆盖、只留最后一张）。
 * - 点击：只点识别出的「接受」按钮中心一下：记下原光标位置和前台窗口 → （必要时）把云顶窗口提到前台
 *   → 确认按钮那个点上确实是云顶窗口 → SetCursorPos → 再核对一次（同一窗口、前台、光标在按钮上）
 *   → SendInput 左键按下/抬起（失败用 mouse_event）→ 光标放回原处 → 前台窗口切回原来的。
 * 每一步都写进 accept-trace（导出诊断能看到；不写完整路径，只写文件名和签名者）。
 */
import {
  type CaptureRegion,
  type RawBitmap,
  acceptRoiRect,
  cropBitmap,
  detectAcceptButton,
  isMostlyBlack
} from '@shared/haru/tft-accept-button'
import type { FallbackProbe } from '@shared/haru/tft-screen-fallback'
import {
  type TftCaptureMode,
  type TftWindowFacts,
  assessTftWindow,
  captureModes,
  roiToScreen,
  sameTftWindow
} from '@shared/haru/tft-window-guard'
import { getTftWindowApi } from '@main/native'
import { app, desktopCapturer, nativeImage } from 'electron'
import type { AkariTftWindowBinding } from 'league-akari-native-win32'
import { rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const TFT_PROCESS_NAMES = ['TFTTencentClient-Win64-Shipping', 'TFTTencentClient', 'TFTClient-Win64-Shipping', 'TFTClient', 'TFT']

export type TftWindowInfo = TftWindowFacts


/** 原生窗口函数（native/win32-x64 的 akari-tools-win64.node，1.6.43 起） */
export type TftWindowApiProvider = () => AkariTftWindowBinding | null

/** 同一时间只跑一个原生调用（原生那边也有锁，这里再排一次队，免得截图和点击交错） */
class SerialQueue {
  private _tail: Promise<unknown> = Promise.resolve()

  run<T>(fn: () => Promise<T>, timeoutMs: number, label: string): Promise<T> {
    const exec = () =>
      new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`native timeout (${label})`)), timeoutMs)
        fn().then(
          (v) => {
            clearTimeout(t)
            resolve(v)
          },
          (e) => {
            clearTimeout(t)
            reject(e)
          }
        )
      })
    const p = this._tail.then(exec, exec)
    this._tail = p.catch(() => {})
    return p
  }
}

/** 识别区域位图 + 它在整窗位图里的位置 */
interface RoiFrame {
  bitmap: RawBitmap
  region: CaptureRegion
  mode: TftCaptureMode
  /** 整窗位图像素 → 屏幕物理像素的比例（window / screen 两种是 1） */
  kx: number
  ky: number
  via: string
}

const BASELINE_TTL_MS = 10 * 60 * 1000
const DIAG_FRAME_FILE = 'tft-accept-last-frame.png'

export class TftScreenClicker {
  private readonly _queue = new SerialQueue()
  private _missingLogged = false
  private _baseline: { key: string; bitmap: RawBitmap; at: number } | null = null
  /** 上次 probe 认定的窗口（点击时核对用） */
  private _win: TftWindowFacts | null = null

  /**
   * @param _saveFrames 诊断开关：返回 true 时才把没认出按钮的识别区域写到硬盘
   */
  constructor(
    private readonly _log: (m: string) => void,
    private readonly _saveFrames: () => boolean = () => false,
    private readonly _api: TftWindowApiProvider = getTftWindowApi,
    private readonly _platform: NodeJS.Platform = process.platform
  ) {}

  /** Windows 且原生窗口函数都在（旧的预编译 .node 没有 → 不支持，兜底整体停用） */
  get supported() {
    return this._platform === 'win32' && this._nativeApi() !== null
  }

  /** 给界面 / 诊断看：不可用的原因；可用时 null */
  get unavailableReason(): string | null {
    if (this._platform !== 'win32') return '仅 Windows 支持'
    if (this._nativeApi() === null) return '原生模块里没有云顶窗口函数（akari-tools-win64.node 版本太旧），画面点击兜底已停用'
    return null
  }

  private _nativeApi(): AkariTftWindowBinding | null {
    let api: AkariTftWindowBinding | null = null
    try {
      api = this._api()
    } catch {
      api = null
    }
    if (!api && this._platform === 'win32' && !this._missingLogged) {
      this._missingLogged = true
      this._log('screen fallback: disabled — native TFT window functions missing (akari-tools-win64.node too old?)')
    }
    return api
  }

  private _call<T>(label: string, timeoutMs: number, fn: (api: AkariTftWindowBinding) => Promise<T>) {
    const api = this._nativeApi()
    if (!api) return Promise.reject(new Error('native TFT window functions missing'))
    return this._queue.run(() => fn(api), timeoutMs, label)
  }

  get diagFramePath() {
    return path.join(app.getPath('userData'), DIAG_FRAME_FILE)
  }

  /** 以前用来提前启动 PowerShell；原生函数不用预热，只在不可用时记一次日志 */
  warmUp() {
    void this.supported
  }

  /** 诊断开关关着时删掉以前存的画面（1.6.37–1.6.40 会无条件存一张整窗缩小图） */
  async removeSavedFrame() {
    try {
      await rm(this.diagFramePath, { force: true })
    } catch {
      // ignore
    }
  }

  /** 丢掉内存里的基准画面（对局开始 / 退出时） */
  releaseCaptures(reason: string) {
    if (this._baseline) this._log(`screen fallback: baseline released (${reason})`)
    this._baseline = null
    this._win = null
  }

  async findWindow(): Promise<TftWindowFacts | null> {
    let r: Awaited<ReturnType<AkariTftWindowBinding['findTftWindow']>>
    try {
      r = await this._call('find', 4000, (api) => api.findTftWindow([...TFT_PROCESS_NAMES]))
    } catch (e: any) {
      this._log(`screen fallback: find window failed: ${e?.message ?? e}`)
      return null
    }
    if (!r?.ok) return null
    const { ok: _ok, ...facts } = r
    return facts
  }

  private _describe(w: TftWindowFacts) {
    return `${w.name} pid ${w.pid} hwnd ${w.hwnd} exe ${w.exe || '?'} signer ${w.signed ? '' : '(invalid) '}${w.signer || '?'} class ${w.cls || '?'} rect ${w.rect.left},${w.rect.top} ${w.rect.width}x${w.rect.height} client ${w.client.width}x${w.client.height} dpi ${w.dpi}${w.foreground ? ' foreground' : ''}${w.count > 1 ? ` (${w.count} windows)` : ''}`
  }

  /** 找窗口并做完整核对；不通过返回原因 */
  private async _trustedWindow(): Promise<
    { ok: true; win: TftWindowFacts; desc: string } | { ok: false; probe: FallbackProbe }
  > {
    const win = await this.findWindow()
    if (!win) {
      return { ok: false, probe: { kind: 'nowindow', detail: `no visible window for ${TFT_PROCESS_NAMES.join('/')}` } }
    }
    const desc = this._describe(win)
    if (win.iconic) return { ok: false, probe: { kind: 'minimized', detail: desc } }
    const a = assessTftWindow(win, TFT_PROCESS_NAMES)
    if (!a.ok) return { ok: false, probe: { kind: 'untrusted', detail: `${a.problems.join('；')}; ${desc}` } }
    return { ok: true, win, desc }
  }

  /** 截识别区域：按 captureModes 顺序尝试，返回第一张不是全黑的 */
  private async _captureRoi(win: TftWindowFacts, notes: string[]): Promise<RoiFrame | null> {
    const roi = acceptRoiRect(win.rect.width, win.rect.height)
    const area = roiToScreen(win.rect, roi)
    for (const mode of captureModes(win)) {
      try {
        const f = mode === 'thumbnail' ? await this._captureThumbnail(win) : await this._grab(win, mode, roi, area)
        if (!f) {
          notes.push(`${mode}: none`)
          continue
        }
        if (isMostlyBlack(f.bitmap)) {
          notes.push(`${mode}: black`)
          continue
        }
        return f
      } catch (e: any) {
        notes.push(`${mode}: ${String(e?.message ?? e).slice(0, 80)}`)
      }
    }
    return null
  }

  private async _grab(
    win: TftWindowFacts,
    mode: 'window' | 'screen',
    roi: { x: number; y: number; width: number; height: number },
    area: { left: number; top: number; width: number; height: number }
  ): Promise<RoiFrame | null> {
    const r = win.rect
    const res = await this._call('grab', 6000, (api) =>
      api.grabTftRegion({ hwnd: win.hwnd, pid: win.pid, mode, rect: r, area })
    )
    if (!res?.ok) throw new Error(String(res?.error ?? 'grab failed'))
    const data = new Uint8Array(res.bgra.buffer, res.bgra.byteOffset, res.bgra.byteLength)
    if (res.width !== area.width || res.height !== area.height || data.length !== area.width * area.height * 4) {
      throw new Error('grab size mismatch')
    }
    return {
      bitmap: { width: res.width, height: res.height, data, order: 'bgra' },
      region: { x: roi.x, y: roi.y, fullWidth: r.width, fullHeight: r.height },
      mode,
      kx: 1,
      ky: 1,
      via: `${mode} ${area.width}x${area.height}`
    }
  }

  /**
   * 最后的办法：Electron 窗口缩略图。desktopCapturer 会给所有窗口生成缩略图，
   * 这里只取 hwnd 对应的那一张、立刻裁出识别区域，数组里的其他缩略图随即丢弃（不读取、不保存）。
   */
  private async _captureThumbnail(win: TftWindowFacts): Promise<RoiFrame | null> {
    const { width, height } = win.rect
    let sources: Electron.DesktopCapturerSource[] | null = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width, height },
      fetchWindowIcons: false
    })
    try {
      const src = sources.find((s) => s.id.split(':')[1] === String(win.hwnd))
      if (!src || src.thumbnail.isEmpty()) return null
      const size = src.thumbnail.getSize()
      const roi = acceptRoiRect(size.width, size.height)
      const full: RawBitmap = {
        width: size.width,
        height: size.height,
        data: new Uint8Array(src.thumbnail.toBitmap()),
        order: 'bgra'
      }
      const bitmap = cropBitmap(full, roi)
      return {
        bitmap,
        region: { x: roi.x, y: roi.y, fullWidth: size.width, fullHeight: size.height },
        mode: 'thumbnail',
        kx: width / size.width,
        ky: height / size.height,
        via: `thumbnail ${size.width}x${size.height} roi ${bitmap.width}x${bitmap.height}`
      }
    } finally {
      sources = null
    }
  }

  private _baselineKey(win: TftWindowFacts, f: RoiFrame) {
    return `${win.hwnd}:${f.mode}:${f.region.fullWidth}x${f.region.fullHeight}:${f.region.x},${f.region.y}:${f.bitmap.width}x${f.bitmap.height}`
  }

  /** 开始排队时截一张没有确认框的识别区域当基准（只在内存里） */
  async captureBaseline() {
    if (!this.supported) return
    try {
      const t = await this._trustedWindow()
      if (!t.ok) {
        this._log(`screen fallback: baseline skipped (${t.probe.kind}: ${t.probe.detail})`)
        return
      }
      const notes: string[] = []
      const f = await this._captureRoi(t.win, notes)
      if (!f) {
        this._log(`screen fallback: baseline capture failed (${notes.join('; ')})`)
        return
      }
      this._baseline = { key: this._baselineKey(t.win, f), bitmap: f.bitmap, at: Date.now() }
      this._log(`screen fallback: baseline captured ${this._baseline.key} via ${f.via}`)
    } catch (e: any) {
      this._log(`screen fallback: baseline failed: ${e?.message ?? e}`)
    }
  }

  private _baselineFor(win: TftWindowFacts, f: RoiFrame) {
    const b = this._baseline
    if (!b) return null
    if (Date.now() - b.at > BASELINE_TTL_MS) {
      this._baseline = null
      return null
    }
    return b.key === this._baselineKey(win, f) ? b.bitmap : null
  }

  async probe(): Promise<FallbackProbe> {
    const t0 = Date.now()
    const t = await this._trustedWindow()
    if (!t.ok) return t.probe
    const { win, desc } = t
    const notes: string[] = []
    const f = await this._captureRoi(win, notes)
    if (!f) return { kind: 'error', detail: `capture failed (${notes.join('; ')}); ${desc}` }
    // 截图之后再核对一次窗口没换、没挪
    const after = await this.findWindow()
    if (!sameTftWindow(win, after)) {
      return { kind: 'error', detail: `window changed during capture; ${desc}` }
    }
    this._win = win
    const det = detectAcceptButton(f.bitmap, { baseline: this._baselineFor(win, f), region: f.region })
    const b = det.best
    const scoreDesc = b
      ? `best ${b.score} ${b.kind} at ${b.x},${b.y} box ${b.box.width}x${b.box.height} parts ${JSON.stringify(b.parts)}${det.second ? ` second ${det.second.score}` : ''}`
      : 'no candidate'
    const skipped = notes.length ? ` (skipped ${notes.join('; ')})` : ''
    const detail = `${desc}; capture via ${f.via}${skipped} in ${Date.now() - t0} ms; ${scoreDesc}; threshold ${det.threshold}; ${det.reason}`
    if (!det.found || !b) {
      if (this._saveFrames()) void this._saveFrame(f.bitmap)
      return { kind: 'none', detail }
    }
    // 整窗位图坐标 → 屏幕物理坐标
    const x = Math.round(win.rect.left + b.x * f.kx)
    const y = Math.round(win.rect.top + b.y * f.ky)
    return { kind: 'found', x, y, score: b.score, winW: win.rect.width, detail: `${detail}; screen point ${x},${y}` }
  }

  /** 诊断（用户打开开关时）：把没认出按钮的识别区域存一张（覆盖，只留最后一张） */
  private async _saveFrame(b: RawBitmap) {
    try {
      const bgra = b.order === 'bgra' ? Buffer.from(b.data) : Buffer.from(rgbaToBgra(b.data))
      const img = nativeImage.createFromBitmap(bgra, { width: b.width, height: b.height })
      const small = img.getSize().width > 960 ? img.resize({ width: 960 }) : img
      await writeFile(this.diagFramePath, small.toPNG())
      this._log(`screen fallback: saved undetected capture region (diagnostic opt-in) to ${DIAG_FRAME_FILE}`)
    } catch {
      // ignore
    }
  }

  async click(x: number, y: number): Promise<{ ok: boolean; detail: string }> {
    const w = this._win
    if (!w) return { ok: false, detail: 'no verified window' }
    const r = w.rect
    let res: Awaited<ReturnType<AkariTftWindowBinding['clickTftWindow']>>
    try {
      res = await this._call('click', 5000, (api) =>
        api.clickTftWindow({ hwnd: w.hwnd, pid: w.pid, x: Math.round(x), y: Math.round(y), rect: r })
      )
    } catch (e: any) {
      return { ok: false, detail: String(e?.message ?? e) }
    }
    if (!res?.ok) return { ok: false, detail: String(res?.error ?? 'unknown') }
    return {
      ok: true,
      detail: `${res.method} (native); focus ${res.switchedFocus ? `switched, restored=${res.restoredFocus}` : 'already TFT'}; cursor restored to ${res.cursorRestored?.join(',')}`
    }
  }

  dispose() {
    this._baseline = null
    this._win = null
  }
}

function rgbaToBgra(d: Uint8Array) {
  const out = new Uint8Array(d.length)
  for (let i = 0; i < d.length; i += 4) {
    out[i] = d[i + 2]
    out[i + 1] = d[i + 1]
    out[i + 2] = d[i]
    out[i + 3] = d[i + 3]
  }
  return out
}
