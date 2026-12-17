/**
 * 1.6.38：顶栏 Haru 图标 → 启动 WeGame。
 *
 * 找 wegame.exe 的顺序：设置里手动选的路径 → 已检测到的（HKCU\wegame\DefaultIcon）→
 * 注册表 Software\Tencent\WeGame 的 InstallPath（HKCU / HKLM / WOW6432Node）→ 各盘常见安装目录。
 * 纯函数部分（候选列表、reg 输出解析）可单测；真正读注册表 / 启动在 index 里。
 */
import path from 'node:path'

export const WEGAME_EXE = 'wegame.exe'

export const WEGAME_REG_KEYS = [
  'HKCU\\Software\\Tencent\\WeGame',
  'HKLM\\SOFTWARE\\Tencent\\WeGame',
  'HKLM\\SOFTWARE\\WOW6432Node\\Tencent\\WeGame'
]

export const WEGAME_COMMON_DIRS = [
  'WeGame',
  'Program Files (x86)\\WeGame',
  'Program Files\\WeGame',
  'Program Files (x86)\\Tencent\\WeGame',
  'Program Files\\Tencent\\WeGame',
  'Tencent\\WeGame',
  'Game\\WeGame',
  'Games\\WeGame'
]

const win = path.win32

/** 目录或 exe 路径 → wegame.exe 路径 */
export function toWeGameExe(p: string | null | undefined): string | null {
  if (!p) return null
  const s = p.trim().replace(/^"+|"+$/g, '')
  if (!s) return null
  if (/\.exe$/i.test(s)) return win.normalize(s)
  return win.join(s, WEGAME_EXE)
}

/** 解析 `reg query <key> /v InstallPath` 的输出 */
export function parseRegQueryValue(stdout: string, valueName = 'InstallPath'): string | null {
  for (const line of stdout.split(/\r?\n/)) {
    const m = line.match(/^\s*(\S.*?)\s+REG_(?:SZ|EXPAND_SZ)\s+(.+?)\s*$/)
    if (m && m[1].toLowerCase() === valueName.toLowerCase()) return m[2]
  }
  return null
}

/** 按优先级排好、去重的候选 wegame.exe 路径 */
export function wegameCandidates(opts: {
  custom?: string | null
  detected?: string | null
  regInstallPaths?: (string | null | undefined)[]
  drives?: string[]
}): string[] {
  const out: string[] = []
  const push = (p: string | null) => {
    if (p && !out.some((x) => x.toLowerCase() === p.toLowerCase())) out.push(p)
  }
  push(toWeGameExe(opts.custom))
  push(toWeGameExe(opts.detected))
  for (const r of opts.regInstallPaths ?? []) push(toWeGameExe(r))
  for (const d of opts.drives ?? ['C:']) {
    const drive = d.replace(/[\\/]+$/, '')
    for (const dir of WEGAME_COMMON_DIRS) push(win.join(`${drive}\\`, dir, WEGAME_EXE))
  }
  return out
}

/** 第一个存在的候选 */
export async function firstExisting(
  candidates: string[],
  exists: (p: string) => Promise<boolean>
): Promise<string | null> {
  for (const c of candidates) {
    if (await exists(c)) return c
  }
  return null
}
