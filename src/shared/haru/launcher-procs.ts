/**
 * 1.6.49：左上角 HARU 图标——WeGame / 英雄联盟 / 云顶已经开着就不再启动，只把主窗口切回「打开游戏」页。
 * 解析 `tasklist /FO CSV /NH` 的输出，纯函数方便单测。
 */
export interface LauncherProcs {
  wegame: boolean
  lol: boolean
  tft: boolean
}

const WEGAME_RE = /^wegame(?:\.exe)?$/i
const LOL_RE = /^(?:leagueclient(?:ux)?|league of legends|client|tcls_core|tclsqmfix)\.exe$/i
const LOL_STRICT_RE = /^(?:leagueclient(?:ux)?|league of legends)\.exe$/i
const TFT_RE = /^tft[\w-]*\.exe$/i

export function parseLauncherProcs(tasklistCsv: string): LauncherProcs {
  const names = [...tasklistCsv.matchAll(/^"([^"]+)"/gm)].map((m) => m[1].trim())
  return {
    wegame: names.some((n) => WEGAME_RE.test(n)),
    // Client.exe 太常见，只认英雄联盟自己的进程名
    lol: names.some((n) => LOL_STRICT_RE.test(n) && LOL_RE.test(n)),
    tft: names.some((n) => TFT_RE.test(n))
  }
}

export function anyLauncherRunning(p: LauncherProcs | null | undefined) {
  return !!p && (p.wegame || p.lol || p.tft)
}
