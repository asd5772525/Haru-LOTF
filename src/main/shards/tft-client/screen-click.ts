/**
 * 云顶「画面点击兜底」的 Windows 部分（1.6.37）
 *
 * - 找窗口 / 点击：常驻一个 PowerShell 子进程（Add-Type 调 user32 / dwmapi），stdin 发命令、stdout 回 JSON。
 *   不加 npm 依赖；Akari 自带的 native 模块只有键盘输入，没有鼠标，所以用 PowerShell。
 *   PowerShell 进程设为 Per-Monitor DPI Aware v2，拿到的窗口坐标、光标坐标都是物理像素。
 * - 截图：Electron desktopCapturer 的窗口缩略图（按窗口物理尺寸取），失败或全黑再用整屏截图裁窗口区域。
 * - 点击：只点识别出的「接受」按钮中心一下：记下原光标位置和前台窗口 → （必要时）把云顶窗口提到前台
 *   → 确认按钮那个点上确实是云顶窗口 → SetCursorPos + SendInput 左键按下/抬起（失败用 mouse_event）
 *   → 光标放回原处 → 前台窗口切回原来的。不做任何别的操作。
 * 每一步都写进 accept-trace（导出诊断能看到）。
 */
import { type RawBitmap, detectAcceptButton } from '@shared/haru/tft-accept-button'
import type { FallbackProbe } from '@shared/haru/tft-screen-fallback'
import cp from 'node:child_process'
import { app, desktopCapturer, type NativeImage, screen } from 'electron'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

export const TFT_PROCESS_NAMES = ['TFTTencentClient-Win64-Shipping', 'TFTTencentClient', 'TFTClient-Win64-Shipping', 'TFTClient', 'TFT']

export interface TftWindowInfo {
  hwnd: number
  pid: number
  name: string
  iconic: boolean
  foreground: boolean
  /** 可见窗口范围（DWM 扩展边框，物理像素） */
  rect: { left: number; top: number; width: number; height: number }
  client: { left: number; top: number; width: number; height: number }
  dpi: number
  count: number
}

const CSHARP = String.raw`
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
public static class HaruTft {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public MOUSEINPUT mi; }
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int size);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);

  public static void Init() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { try { SetProcessDPIAware(); } catch {} }
  }

  static string Rect(RECT r) { return "{\"left\":" + r.L + ",\"top\":" + r.T + ",\"width\":" + (r.R - r.L) + ",\"height\":" + (r.B - r.T) + "}"; }

  public static string Find(string names) {
    IntPtr best = IntPtr.Zero; int bestPid = 0; string bestName = ""; int count = 0;
    foreach (string n in names.Split(',')) {
      Process[] ps; try { ps = Process.GetProcessesByName(n); } catch { continue; }
      foreach (Process p in ps) {
        IntPtr h = IntPtr.Zero; try { h = p.MainWindowHandle; } catch {}
        if (h == IntPtr.Zero || !IsWindowVisible(h)) continue;
        count++;
        if (best == IntPtr.Zero) { best = h; bestPid = p.Id; bestName = n; }
      }
      if (best != IntPtr.Zero) break;
    }
    if (best == IntPtr.Zero) return "{\"ok\":false,\"error\":\"nowindow\"}";
    RECT wr; if (DwmGetWindowAttribute(best, 9, out wr, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(best, out wr);
    RECT cr; GetClientRect(best, out cr); POINT o = new POINT(); ClientToScreen(best, ref o);
    RECT cs = new RECT(); cs.L = o.X; cs.T = o.Y; cs.R = o.X + cr.R; cs.B = o.Y + cr.B;
    uint dpi = 96; try { dpi = GetDpiForWindow(best); } catch {}
    return "{\"ok\":true,\"hwnd\":" + best.ToInt64() + ",\"pid\":" + bestPid + ",\"name\":\"" + bestName + "\",\"iconic\":" + (IsIconic(best) ? "true" : "false")
      + ",\"foreground\":" + (GetForegroundWindow() == best ? "true" : "false") + ",\"rect\":" + Rect(wr) + ",\"client\":" + Rect(cs) + ",\"dpi\":" + dpi + ",\"count\":" + count + "}";
  }

  static bool Button(uint flag) {
    INPUT[] a = new INPUT[1]; a[0].type = 0; a[0].mi.dwFlags = flag;
    return SendInput(1, a, Marshal.SizeOf(typeof(INPUT))) == 1;
  }

  public static string Click(long hwndL, int x, int y) {
    IntPtr hwnd = new IntPtr(hwndL);
    if (IsIconic(hwnd)) return "{\"ok\":false,\"error\":\"minimized\"}";
    RECT wr; if (DwmGetWindowAttribute(hwnd, 9, out wr, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(hwnd, out wr);
    if (x <= wr.L || x >= wr.R || y <= wr.T || y >= wr.B) return "{\"ok\":false,\"error\":\"point outside window\"}";
    POINT old; GetCursorPos(out old);
    IntPtr prev = GetForegroundWindow();
    bool switched = false;
    if (prev != hwnd) {
      uint pid; uint fgThread = GetWindowThreadProcessId(prev, out pid); uint me = GetCurrentThreadId();
      bool att = fgThread != 0 && fgThread != me && AttachThreadInput(me, fgThread, true);
      SetForegroundWindow(hwnd);
      if (att) AttachThreadInput(me, fgThread, false);
      Thread.Sleep(80);
      switched = true;
      if (GetForegroundWindow() != hwnd) return "{\"ok\":false,\"error\":\"could not bring TFT to foreground\"}";
    }
    POINT pt = new POINT(); pt.X = x; pt.Y = y;
    IntPtr top = GetAncestor(WindowFromPoint(pt), 2);
    if (top != hwnd) {
      if (switched && prev != IntPtr.Zero) SetForegroundWindow(prev);
      return "{\"ok\":false,\"error\":\"another window covers the button\"}";
    }
    SetCursorPos(x, y);
    Thread.Sleep(40);
    string method = "SendInput";
    if (!Button(0x0002)) { method = "mouse_event"; mouse_event(0x0002, 0, 0, 0, UIntPtr.Zero); }
    Thread.Sleep(45);
    if (method == "SendInput") { if (!Button(0x0004)) mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero); } else mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero);
    Thread.Sleep(60);
    SetCursorPos(old.X, old.Y);
    bool restored = false;
    if (switched && prev != IntPtr.Zero) { Thread.Sleep(60); restored = SetForegroundWindow(prev); }
    return "{\"ok\":true,\"method\":\"" + method + "\",\"switchedFocus\":" + (switched ? "true" : "false") + ",\"restoredFocus\":" + (restored ? "true" : "false") + ",\"cursorRestored\":[" + old.X + "," + old.Y + "]}";
  }
}
`

const PS_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
${CSHARP}
'@
[HaruTft]::Init()
[Console]::Out.WriteLine('@@READY')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null -or $line -eq 'quit') { break }
  $p = $line.Split(' ')
  $out = ''
  try {
    if ($p[0] -eq 'find') { $out = [HaruTft]::Find($p[1]) }
    elseif ($p[0] -eq 'click') { $out = [HaruTft]::Click([long]$p[1], [int]$p[2], [int]$p[3]) }
    else { $out = '{"ok":false,"error":"bad command"}' }
  } catch { $out = '{"ok":false,"error":"exception"}' }
  [Console]::Out.WriteLine('@@' + $out)
}
`

/** 常驻 PowerShell 助手 */
class PsHelper {
  private _proc: cp.ChildProcessWithoutNullStreams | null = null
  private _ready: Promise<void> | null = null
  private _buf = ''
  private _waiters: ((line: string) => void)[] = []
  private _queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly _log: (m: string) => void) {}

  private _start(): Promise<void> {
    if (this._ready) return this._ready
    this._ready = new Promise<void>((resolve, reject) => {
      const enc = Buffer.from(PS_SCRIPT, 'utf16le').toString('base64')
      const proc = cp.spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc],
        { windowsHide: true }
      )
      this._proc = proc
      const t0 = Date.now()
      const timer = setTimeout(() => reject(new Error('PowerShell helper start timeout')), 15_000)
      let readyDone = false
      proc.stdout.setEncoding('utf8')
      proc.stdout.on('data', (d: string) => {
        this._buf += d
        let i: number
        while ((i = this._buf.indexOf('\n')) >= 0) {
          const line = this._buf.slice(0, i).trim()
          this._buf = this._buf.slice(i + 1)
          if (!line.startsWith('@@')) continue
          if (line === '@@READY' && !readyDone) {
            readyDone = true
            clearTimeout(timer)
            this._log(`screen fallback: PowerShell helper ready in ${Date.now() - t0} ms`)
            resolve()
            continue
          }
          this._waiters.shift()?.(line.slice(2))
        }
      })
      proc.stderr.on('data', (d) => this._log(`screen fallback: helper stderr: ${String(d).slice(0, 200)}`))
      const dead = (why: string) => {
        clearTimeout(timer)
        this._proc = null
        this._ready = null
        for (const w of this._waiters.splice(0)) w('{"ok":false,"error":"helper exited"}')
        if (!readyDone) reject(new Error(why))
      }
      proc.on('exit', (code) => dead(`PowerShell helper exited (${code})`))
      proc.on('error', (e) => dead(`PowerShell helper error: ${e.message}`))
    })
    this._ready.catch(() => {
      this._ready = null
    })
    return this._ready
  }

  /** 提前启动（开始排队时），省掉确认框弹出时的编译时间 */
  warmUp() {
    void this._start().catch((e) => this._log(`screen fallback: helper warm-up failed: ${e?.message ?? e}`))
  }

  call(cmd: string, timeoutMs = 4000): Promise<any> {
    const run = async () => {
      await this._start()
      const proc = this._proc
      if (!proc) throw new Error('helper not running')
      const line = await new Promise<string>((resolve, reject) => {
        const t = setTimeout(() => {
          const i = this._waiters.indexOf(waiter)
          if (i >= 0) this._waiters.splice(i, 1)
          reject(new Error(`helper timeout (${cmd.split(' ')[0]})`))
        }, timeoutMs)
        const waiter = (l: string) => {
          clearTimeout(t)
          resolve(l)
        }
        this._waiters.push(waiter)
        proc.stdin.write(`${cmd}\n`)
      })
      return JSON.parse(line)
    }
    const p = this._queue.then(run, run)
    this._queue = p.catch(() => {})
    return p
  }

  dispose() {
    try {
      this._proc?.stdin.write('quit\n')
      this._proc?.kill()
    } catch {
      // ignore
    }
    this._proc = null
    this._ready = null
  }
}

function toRaw(img: NativeImage): RawBitmap {
  const { width, height } = img.getSize()
  return { width, height, data: new Uint8Array(img.toBitmap()), order: 'bgra' }
}

export class TftScreenClicker {
  private readonly _ps: PsHelper
  private _baseline: RawBitmap | null = null
  private _baselineKey = ''

  constructor(private readonly _log: (m: string) => void) {
    this._ps = new PsHelper(_log)
  }

  get supported() {
    return process.platform === 'win32'
  }

  warmUp() {
    if (this.supported) this._ps.warmUp()
  }

  async findWindow(): Promise<TftWindowInfo | null> {
    const r = await this._ps.call(`find ${TFT_PROCESS_NAMES.join(',')}`)
    if (!r?.ok) return null
    return r as TftWindowInfo
  }

  /** 截云顶窗口（位图像素和 win.rect 一一对应） */
  private async _capture(win: TftWindowInfo): Promise<{ img: NativeImage; via: string } | null> {
    const { width, height } = win.rect
    try {
      const sources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width, height },
        fetchWindowIcons: false
      })
      const src = sources.find((s) => s.id.split(':')[1] === String(win.hwnd))
      if (src && !src.thumbnail.isEmpty()) return { img: src.thumbnail, via: `window source ${src.id}` }
      this._log(`screen fallback: window source for hwnd ${win.hwnd} not found among ${sources.length} windows`)
    } catch (e: any) {
      this._log(`screen fallback: window capture failed: ${e?.message ?? e}`)
    }
    return this._captureScreen(win)
  }

  /** 整屏截图再裁出窗口区域（独占全屏 / 窗口截图失败时） */
  private async _captureScreen(win: TftWindowInfo): Promise<{ img: NativeImage; via: string } | null> {
    try {
      const displays = screen.getAllDisplays()
      const cx = win.rect.left + win.rect.width / 2
      const cy = win.rect.top + win.rect.height / 2
      let target: { id: number; phys: Electron.Rectangle } | null = null
      for (const d of displays) {
        const phys = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds
        if (cx >= phys.x && cx < phys.x + phys.width && cy >= phys.y && cy < phys.y + phys.height) {
          target = { id: d.id, phys }
          break
        }
      }
      if (!target) return null
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: target.phys.width, height: target.phys.height }
      })
      const src = sources.find((s) => s.display_id === String(target!.id)) ?? (sources.length === 1 ? sources[0] : null)
      if (!src) return null
      const full = src.thumbnail
      const sz = full.getSize()
      const k = sz.width / target.phys.width
      const left = Math.max(0, Math.round((win.rect.left - target.phys.x) * k))
      const top = Math.max(0, Math.round((win.rect.top - target.phys.y) * k))
      const w = Math.min(sz.width - left, Math.round(win.rect.width * k))
      const h = Math.min(sz.height - top, Math.round(win.rect.height * k))
      if (w < 200 || h < 120) return null
      // 裁剪后若窗口部分在屏幕外，坐标映射按裁剪区域算（见 probe 里的 offset）
      const img = full.crop({ x: left, y: top, width: w, height: h })
      return { img, via: `screen ${src.id} crop ${left},${top} ${w}x${h} k=${k.toFixed(3)}` }
    } catch (e: any) {
      this._log(`screen fallback: screen capture failed: ${e?.message ?? e}`)
      return null
    }
  }

  /** 开始排队时截一张没有确认框的画面当基准 */
  async captureBaseline() {
    if (!this.supported) return
    this._ps.warmUp()
    try {
      const win = await this.findWindow()
      if (!win || win.iconic) {
        this._log(`screen fallback: baseline skipped (${win ? 'minimized' : 'no TFT window'})`)
        return
      }
      const cap = await this._capture(win)
      if (!cap) return
      this._baseline = toRaw(cap.img)
      this._baselineKey = `${win.hwnd}:${this._baseline.width}x${this._baseline.height}`
      this._log(`screen fallback: baseline captured ${this._baselineKey} via ${cap.via}`)
    } catch (e: any) {
      this._log(`screen fallback: baseline failed: ${e?.message ?? e}`)
    }
  }

  private _hwnd = 0

  async probe(): Promise<FallbackProbe> {
    const t0 = Date.now()
    const win = await this.findWindow()
    if (!win) return { kind: 'nowindow', detail: `no visible window for ${TFT_PROCESS_NAMES.join('/')}` }
    const winDesc = `${win.name} pid ${win.pid} hwnd ${win.hwnd} rect ${win.rect.left},${win.rect.top} ${win.rect.width}x${win.rect.height} client ${win.client.width}x${win.client.height} dpi ${win.dpi}${win.foreground ? ' foreground' : ''}${win.count > 1 ? ` (${win.count} windows)` : ''}`
    if (win.iconic) return { kind: 'minimized', detail: winDesc }
    if (win.rect.width < 300 || win.rect.height < 200) return { kind: 'error', detail: `window too small: ${winDesc}` }
    this._hwnd = win.hwnd
    const cap = await this._capture(win)
    if (!cap) return { kind: 'error', detail: `capture failed; ${winDesc}` }
    let frame = toRaw(cap.img)
    const viaScreen = cap.via.startsWith('screen')
    let det = detectAcceptButton(frame, { baseline: this._baselineFor(win, frame) })
    let via = cap.via
    if (!det.found && /黑/.test(det.reason) && !viaScreen && win.foreground) {
      const alt = await this._captureScreen(win)
      if (alt) {
        frame = toRaw(alt.img)
        via = alt.via
        det = detectAcceptButton(frame, { baseline: this._baselineFor(win, frame) })
      }
    }
    const b = det.best
    const scoreDesc = b
      ? `best ${b.score} ${b.kind} at ${b.x},${b.y} box ${b.box.width}x${b.box.height} parts ${JSON.stringify(b.parts)}${det.second ? ` second ${det.second.score}` : ''}`
      : 'no candidate'
    const detail = `${winDesc}; capture ${frame.width}x${frame.height} via ${via} in ${Date.now() - t0} ms; ${scoreDesc}; threshold ${det.threshold}; ${det.reason}`
    if (!det.found || !b) {
      void this._saveFrame(cap.img)
      return { kind: 'none', detail }
    }
    // 位图坐标 → 屏幕物理坐标
    const kx = win.rect.width / frame.width
    const ky = win.rect.height / frame.height
    let x: number
    let y: number
    if (via.startsWith('screen')) {
      const m = /crop (\d+),(\d+) \d+x\d+ k=([\d.]+)/.exec(via)
      const k = m ? Number(m[3]) : 1
      const phys = this._screenOrigin(win)
      x = Math.round(phys.x + (Number(m?.[1] ?? 0) + b.x) / k)
      y = Math.round(phys.y + (Number(m?.[2] ?? 0) + b.y) / k)
    } else {
      x = Math.round(win.rect.left + b.x * kx)
      y = Math.round(win.rect.top + b.y * ky)
    }
    return { kind: 'found', x, y, score: b.score, winW: win.rect.width, detail: `${detail}; screen point ${x},${y}` }
  }

  private _screenOrigin(win: TftWindowInfo) {
    const cx = win.rect.left + win.rect.width / 2
    const cy = win.rect.top + win.rect.height / 2
    for (const d of screen.getAllDisplays()) {
      const p = screen.dipToScreenRect(null, d.bounds)
      if (cx >= p.x && cx < p.x + p.width && cy >= p.y && cy < p.y + p.height) return p
    }
    return { x: 0, y: 0, width: 0, height: 0 }
  }

  private _baselineFor(win: TftWindowInfo, frame: RawBitmap) {
    if (!this._baseline) return null
    return this._baselineKey === `${win.hwnd}:${frame.width}x${frame.height}` ? this._baseline : null
  }

  /** 没认出按钮时存一张缩小的画面，方便以后调识别（只存最后一张，覆盖） */
  private async _saveFrame(img: NativeImage) {
    try {
      const small = img.getSize().width > 960 ? img.resize({ width: 960 }) : img
      const file = path.join(app.getPath('userData'), 'tft-accept-last-frame.png')
      await writeFile(file, small.toPNG())
      this._log(`screen fallback: saved undetected frame to ${file}`)
    } catch {
      // ignore
    }
  }

  async click(x: number, y: number): Promise<{ ok: boolean; detail: string }> {
    if (!this._hwnd) return { ok: false, detail: 'no window' }
    const r = await this._ps.call(`click ${this._hwnd} ${Math.round(x)} ${Math.round(y)}`, 5000)
    if (!r?.ok) return { ok: false, detail: String(r?.error ?? 'unknown') }
    return {
      ok: true,
      detail: `${r.method}; focus ${r.switchedFocus ? `switched, restored=${r.restoredFocus}` : 'already TFT'}; cursor restored to ${r.cursorRestored?.join(',')}`
    }
  }

  dispose() {
    this._ps.dispose()
  }
}
