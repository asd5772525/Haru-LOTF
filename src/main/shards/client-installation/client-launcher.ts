import { execFileHelper } from '@main/utils/helper-proc'
import {
  LOL_PROCESS_NAMES,
  TFT_PROCESS_NAMES,
  WEGAME_PROCESS_NAMES,
  runningProcessNames,
  tasklistCsv
} from '@main/utils/procs'
import path from 'node:path'
import { dialog } from 'electron'
import cp from 'node:child_process'
import util from 'node:util'

import { type LauncherProcs, parseLauncherProcs } from '@shared/haru/launcher-procs'

import type { ClientInstallationMainContext } from './context'
import { fsExists } from './install-cache'
import { shouldAllowWindowsOnlyLaunch } from './platform'
import {
  WEGAME_REG_KEYS,
  firstExisting,
  parseRegQueryValue,
  toWeGameExe,
  wegameCandidates
} from './wegame'

const execFileAsync = util.promisify(cp.execFile)

export class ClientInstallationLauncher {
  constructor(private readonly _context: ClientInstallationMainContext) {}

  launchTencentTcls() {
    if (!shouldAllowWindowsOnlyLaunch()) {
      this._context.logger.info('Skip TCLS launch on unsupported platform', {
        platform: process.platform
      })
      return
    }

    if (!this._context.state.tclsExecutablePath) {
      return
    }

    return this._spawnDetachedShell(this._context.state.tclsExecutablePath, 'TCLS client')
  }

  launchWeGameLeagueOfLegends() {
    if (!shouldAllowWindowsOnlyLaunch()) {
      this._context.logger.info('Skip WeGame League of Legends launch on unsupported platform', {
        platform: process.platform
      })
      return
    }

    if (!this._context.state.weGameLauncherExecutablePath) {
      return
    }

    return this._spawnDetachedShell(
      this._context.state.weGameLauncherExecutablePath,
      'WeGame (LoL) client'
    )
  }

  launchWeGame() {
    if (!shouldAllowWindowsOnlyLaunch()) {
      this._context.logger.info('Skip WeGame launch on unsupported platform', {
        platform: process.platform
      })
      return
    }

    if (!this._context.state.weGameExecutablePath) {
      return
    }

    return this._spawnDetachedShell(this._context.state.weGameExecutablePath, 'WeGame client')
  }

  /** 1.6.38：找 wegame.exe（手动路径 → 已检测 → 注册表 InstallPath → 常见目录） */
  async resolveWeGamePath(customPath?: string | null, opts: { force?: boolean } = {}) {
    if (!shouldAllowWindowsOnlyLaunch()) return null
    // 1.6.46：手动路径 → 缓存里上次找到的 → 才去查注册表 / 常见目录
    const custom = toWeGameExe(customPath)
    if (custom && (await fsExists(custom))) return custom
    const cache = this._context.installCache
    const cached = cache.data.resolvedWeGameExe
    if (!opts.force && cached) {
      if (await fsExists(cached)) return cached
      cache.data.resolvedWeGameExe = null
    }
    const regInstallPaths: string[] = []
    for (const key of WEGAME_REG_KEYS) {
      try {
        const { stdout } = await execFileHelper('reg', ['query', key, '/v', 'InstallPath'], {
          windowsHide: true,
          timeout: 3000
        })
        const v = parseRegQueryValue(String(stdout))
        if (v) regInstallPaths.push(v)
      } catch {
        // 没有这个键
      }
    }
    const candidates = wegameCandidates({
      custom: customPath,
      detected: this._context.state.weGameExecutablePath,
      regInstallPaths,
      drives: ['C:', 'D:', 'E:', 'F:', 'G:']
    })
    const found = await firstExisting(candidates, fsExists)
    if (found !== cached || opts.force) {
      // 手动路径不写进缓存（它本来就存在设置里）
      const auto = found && custom && found.toLowerCase() === custom.toLowerCase() ? cached : found
      cache.save({ resolvedWeGameExe: auto }).catch((e) =>
        this._context.logger.warn('Failed to save installation cache', e)
      )
    }
    return found
  }

  /** 1.6.49：WeGame / 英雄联盟 / 云顶是否已经在运行（顶栏 HARU 图标用，开着就不再启动） */
  async getLauncherProcesses(): Promise<LauncherProcs | null> {
    if (process.platform !== 'win32') return null
    // 1.6.97：先用 native 查进程快照；native 不可用才退回 tasklist
    const [wg, lol, tft] = await Promise.all([
      runningProcessNames(WEGAME_PROCESS_NAMES),
      runningProcessNames(LOL_PROCESS_NAMES),
      runningProcessNames(TFT_PROCESS_NAMES)
    ])
    if (wg && lol && tft) return { wegame: wg.length > 0, lol: lol.length > 0, tft: tft.length > 0 }
    try {
      return parseLauncherProcs(await tasklistCsv())
    } catch (e) {
      this._context.logger.warn('tasklist failed', e)
      return null
    }
  }

  /** 顶栏 Haru 图标：启动 WeGame（已开着时 WeGame 自己是单实例，会把已有窗口带到前面） */
  async launchWeGameAuto(customPath?: string | null) {
    if (!shouldAllowWindowsOnlyLaunch()) {
      return { ok: false as const, reason: 'unsupported' as const }
    }
    const p = await this.resolveWeGamePath(customPath)
    if (!p) return { ok: false as const, reason: 'not-found' as const }
    try {
      await this._spawnDetachedShell(p, 'WeGame client (haru)')
      this._context.logger.info('Launched WeGame', p)
      return { ok: true as const, path: p }
    } catch (e: any) {
      return { ok: false as const, reason: 'spawn-failed' as const, path: p, error: String(e?.message ?? e) }
    }
  }

  /** 设置里「WeGame 路径 › 选择」 */
  async pickWeGamePath() {
    const r = await dialog.showOpenDialog({
      title: '选择 WeGame 程序（wegame.exe）',
      properties: ['openFile'],
      filters: [{ name: 'WeGame', extensions: ['exe'] }]
    })
    if (r.canceled || !r.filePaths[0]) return null
    return r.filePaths[0]
  }

  async launchDefaultRiotClient() {
    const executablePath = this._context.state.officialRiotClientExecutablePath

    if (!executablePath) {
      return
    }

    const args = ['--launch-product=league_of_legends', '--launch-patchline=live']

    if (process.platform === 'win32') {
      return this._spawnDetachedShell(executablePath, 'Riot client', args)
    }

    if (process.platform === 'darwin' && executablePath.endsWith('.app')) {
      await execFileAsync('open', ['-a', executablePath, '--args', ...args])
      return
    }

    await execFileAsync(executablePath, args, { cwd: path.dirname(executablePath) })
  }

  private _spawnDetachedShell(executablePath: string, label: string, args: string[] = []) {
    return new Promise<void>((resolve, reject) => {
      // 1.6.59：工作目录设成游戏 / WeGame 自己的目录。以前继承本程序的安装目录，
      // WeGame、Riot Client 会一直占着 Haru 的安装目录，在线更新替换目录时报 os error 32
      const child = cp.spawn(`"${executablePath}"`, args, {
        detached: true,
        stdio: 'ignore',
        shell: true,
        cwd: path.dirname(executablePath)
      })

      let hasError = false
      child.on('error', (error) => {
        hasError = true
        this._context.logger.warn(`Failed to launch ${label}`, executablePath, error)
        reject(error)
      })

      setImmediate(() => {
        if (hasError) {
          return
        }

        child.unref()
        resolve()
      })
    })
  }
}
