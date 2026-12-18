/**
 * 云顶「画面点击兜底」：截图 / 点击之前确认这个窗口真的是云顶客户端（1.6.41）。
 *
 * 思路参考 AotoWR2/TFT-Auto-Accept v1.1（MIT，2026-12-14，"stricter client checks, capture privacy"），
 * 没有复制代码，按 Haru 的结构重写：
 * - 进程：可执行文件名必须是已知的云顶客户端，且查得到完整路径；
 * - 签名：可执行文件 Authenticode 签名有效，签名者是 Riot Games 或腾讯；
 * - 窗口：顶层、无所有者、可见、没有被 DWM 隐藏（cloaked），窗口类是 Unreal 引擎的 UnrealWindow；
 * - 尺寸：客户区 ≥ 640×360、≤ 16384，宽高比 1.2–2.6；
 * - 唯一：同时有多个候选窗口时不猜，不截不点；
 * - 截图 / 点击前后各核对一次：还是同一个窗口（hwnd、进程、位置大小都没变）。
 */

export const TFT_WINDOW_CLASSES = ['UnrealWindow']
export const TFT_SIGNER_PATTERNS = [/riot games/i, /tencent/i, /腾讯/]
export const TFT_MIN_CLIENT = { width: 640, height: 360 }
export const TFT_MAX_SIDE = 16384
export const TFT_ASPECT = { min: 1.2, max: 2.6 }

export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

/** 原生 findTftWindow 返回的原始事实（1.6.43 前是 PowerShell 助手的 find 命令） */
export interface TftWindowFacts {
  hwnd: number
  pid: number
  /** 进程名（不含 .exe） */
  name: string
  /** 可执行文件名（只留文件名，完整路径不进日志） */
  exe: string
  /** 查到了完整路径 */
  pathOk: boolean
  /** Authenticode 签名有效 */
  signed: boolean
  /** 签名证书的显示名 */
  signer: string
  cls: string
  owned: boolean
  visible: boolean
  cloaked: boolean
  iconic: boolean
  foreground: boolean
  /** 可见窗口范围（DWM 扩展边框，物理像素） */
  rect: ScreenRect
  client: ScreenRect
  dpi: number
  /** 符合进程名的可见顶层窗口数 */
  count: number
}

export interface TftWindowAssessment {
  ok: boolean
  /** 不通过的原因（中文，写进诊断） */
  problems: string[]
}

export function assessTftWindow(
  f: TftWindowFacts,
  processNames: readonly string[]
): TftWindowAssessment {
  const problems: string[] = []
  const names = processNames.map((n) => n.toLowerCase())
  const exeBase = f.exe.toLowerCase().replace(/\.exe$/, '')
  if (!names.includes(f.name.toLowerCase())) problems.push(`进程名 ${f.name} 不在云顶客户端列表里`)
  if (!f.pathOk || !f.exe) problems.push('查不到进程的可执行文件路径')
  else if (exeBase !== f.name.toLowerCase() || !f.exe.toLowerCase().endsWith('.exe'))
    problems.push(`可执行文件 ${f.exe} 和进程名 ${f.name} 对不上`)
  if (!f.signed) problems.push('可执行文件没有有效的数字签名')
  else if (!TFT_SIGNER_PATTERNS.some((re) => re.test(f.signer)))
    problems.push(`签名者「${f.signer || '未知'}」不是 Riot / 腾讯`)
  if (!TFT_WINDOW_CLASSES.includes(f.cls))
    problems.push(`窗口类 ${f.cls || '未知'} 不是 Unreal 游戏窗口`)
  if (f.owned) problems.push('不是独立的顶层窗口（有所有者窗口）')
  if (!f.visible) problems.push('窗口不可见')
  if (f.cloaked) problems.push('窗口被系统隐藏（cloaked / 其他虚拟桌面）')
  if (f.count > 1) problems.push(`同时有 ${f.count} 个候选窗口，不确定是哪一个`)
  if (!f.iconic) {
    const { width: w, height: h } = f.client
    if (w < TFT_MIN_CLIENT.width || h < TFT_MIN_CLIENT.height)
      problems.push(`客户区 ${w}×${h} 太小`)
    else if (w > TFT_MAX_SIDE || h > TFT_MAX_SIDE) problems.push(`客户区 ${w}×${h} 异常`)
    else {
      const aspect = w / h
      if (aspect < TFT_ASPECT.min || aspect > TFT_ASPECT.max)
        problems.push(`客户区宽高比 ${aspect.toFixed(2)} 不像游戏画面`)
    }
    if (f.rect.width < f.client.width - 2 || f.rect.height < f.client.height - 2)
      problems.push('窗口范围比客户区还小（数据异常）')
  }
  return { ok: problems.length === 0, problems }
}

export function sameRect(a: ScreenRect, b: ScreenRect) {
  return a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
}

/** 截图 / 点击前后核对：还是同一个窗口、没挪动 */
export function sameTftWindow(a: TftWindowFacts, b: TftWindowFacts | null | undefined) {
  return !!b && a.hwnd === b.hwnd && a.pid === b.pid && sameRect(a.rect, b.rect) && !b.iconic
}

export type TftCaptureMode = 'window' | 'screen' | 'thumbnail'

/**
 * 截图方式（按顺序尝试）：
 * - window：只渲染云顶这个窗口（PrintWindow），被别的窗口挡住也只拿到云顶自己的画面；
 * - screen：从屏幕上拷识别区域那一块 —— 只在云顶是前台窗口、这块没被别的窗口挡住时用，
 *   否则会拷到别的程序的内容；
 * - thumbnail：Electron desktopCapturer 窗口缩略图（最后的办法：它会给所有窗口生成缩略图，
 *   拿到后只留云顶那一张的识别区域，其余立刻丢掉）。
 */
export function captureModes(f: Pick<TftWindowFacts, 'foreground'>): TftCaptureMode[] {
  return f.foreground ? ['window', 'screen', 'thumbnail'] : ['window', 'thumbnail']
}

/** 识别区域（整窗位图坐标）→ 屏幕矩形（物理像素），整窗位图和 rect 一一对应 */
export function roiToScreen(
  rect: ScreenRect,
  roi: { x: number; y: number; width: number; height: number }
): ScreenRect {
  return { left: rect.left + roi.x, top: rect.top + roi.y, width: roi.width, height: roi.height }
}
