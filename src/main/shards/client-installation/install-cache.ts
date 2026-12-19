/**
 * 1.6.46：安装路径缓存。
 *
 * 以前每次启动（含每次更新后）都会重新跑注册表 + 扫盘 + WeGame 查找。现在把检测结果存到
 * userData/client-installation-cache.json（更新只替换安装目录，不碰 userData），启动时先读缓存，
 * 用 fs.access 逐个校验，只对失效的条目重新扫描。设置里「重新扫描」可强制全量重扫。
 *
 * 纯函数（parse / validate）可单测；读写文件在 InstallCacheStore 里。
 */
import fs from 'node:fs'
import path from 'node:path'

export const INSTALL_CACHE_FILENAME = 'client-installation-cache.json'
export const INSTALL_CACHE_VERSION = 1

export interface InstallCache {
  v: number
  savedAt: number
  tencentInstallationPath: string | null
  tclsExecutablePath: string | null
  weGameLauncherExecutablePath: string | null
  /** 注册表 HKCU\wegame\DefaultIcon 检测到的 */
  weGameExecutablePath: string | null
  /** resolveWeGamePath 最后一次找到的 wegame.exe（自动查找，不含手动路径） */
  resolvedWeGameExe: string | null
  officialRiotClientExecutablePath: string | null
  leagueClientExecutablePaths: string[]
}

export type InstallCacheKey = Exclude<keyof InstallCache, 'v' | 'savedAt'>

export const SINGLE_PATH_KEYS = [
  'tencentInstallationPath',
  'tclsExecutablePath',
  'weGameLauncherExecutablePath',
  'weGameExecutablePath',
  'resolvedWeGameExe',
  'officialRiotClientExecutablePath'
] as const satisfies readonly InstallCacheKey[]

export function emptyInstallCache(): InstallCache {
  return {
    v: INSTALL_CACHE_VERSION,
    savedAt: 0,
    tencentInstallationPath: null,
    tclsExecutablePath: null,
    weGameLauncherExecutablePath: null,
    weGameExecutablePath: null,
    resolvedWeGameExe: null,
    officialRiotClientExecutablePath: null,
    leagueClientExecutablePaths: []
  }
}

const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x : null)

/** 解析缓存文件内容；格式不对 / 版本不对返回 null（当作没有缓存） */
export function parseInstallCache(raw: string | null | undefined): InstallCache | null {
  if (!raw) return null
  let j: any
  try {
    j = JSON.parse(raw)
  } catch {
    return null
  }
  if (!j || typeof j !== 'object' || j.v !== INSTALL_CACHE_VERSION) return null
  const c = emptyInstallCache()
  c.savedAt = typeof j.savedAt === 'number' ? j.savedAt : 0
  for (const k of SINGLE_PATH_KEYS) c[k] = str(j[k])
  c.leagueClientExecutablePaths = Array.isArray(j.leagueClientExecutablePaths)
    ? j.leagueClientExecutablePaths.filter((x: unknown) => typeof x === 'string' && x)
    : []
  return c
}

export interface InstallCacheValidation {
  /** 只保留仍然存在的路径 */
  valid: InstallCache
  /** 缓存里有、但已经不存在的条目 → 需要重新扫描 */
  invalid: InstallCacheKey[]
}

/** 用 exists（实际是 fs.access）逐个校验缓存条目 */
export async function validateInstallCache(
  cache: InstallCache,
  exists: (p: string) => Promise<boolean>
): Promise<InstallCacheValidation> {
  const valid: InstallCache = { ...cache, leagueClientExecutablePaths: [] }
  const invalid: InstallCacheKey[] = []
  await Promise.all(
    SINGLE_PATH_KEYS.map(async (k) => {
      const p = cache[k]
      if (p && !(await exists(p))) {
        valid[k] = null
        invalid.push(k)
      }
    })
  )
  const lc = await Promise.all(
    cache.leagueClientExecutablePaths.map(async (p) => ((await exists(p)) ? p : null))
  )
  valid.leagueClientExecutablePaths = lc.filter((p): p is string => !!p)
  if (valid.leagueClientExecutablePaths.length < cache.leagueClientExecutablePaths.length) {
    invalid.push('leagueClientExecutablePaths')
  }
  invalid.sort()
  return { valid, invalid }
}

/** 哪几组扫描需要重跑 */
export function scansNeeded(
  hasCache: boolean,
  invalid: InstallCacheKey[]
): { tencent: boolean; wegameReg: boolean; league: boolean; wegameResolve: boolean } {
  if (!hasCache) return { tencent: true, wegameReg: true, league: true, wegameResolve: true }
  const has = (...ks: InstallCacheKey[]) => ks.some((k) => invalid.includes(k))
  return {
    tencent: has('tencentInstallationPath', 'tclsExecutablePath', 'weGameLauncherExecutablePath'),
    wegameReg: has('weGameExecutablePath'),
    league: has('leagueClientExecutablePaths', 'officialRiotClientExecutablePath'),
    wegameResolve: has('resolvedWeGameExe')
  }
}

export const fsExists = async (p: string) => {
  try {
    await fs.promises.access(p)
    return true
  } catch {
    return false
  }
}

export class InstallCacheStore {
  data: InstallCache = emptyInstallCache()
  loaded = false

  constructor(private readonly _dirGetter: () => string) {}

  get filePath() {
    return path.join(this._dirGetter(), INSTALL_CACHE_FILENAME)
  }

  async load(): Promise<InstallCache | null> {
    let raw: string | null = null
    try {
      raw = await fs.promises.readFile(this.filePath, 'utf-8')
    } catch {
      raw = null
    }
    const c = parseInstallCache(raw)
    this.loaded = !!c
    if (c) this.data = c
    return c
  }

  async save(patch: Partial<InstallCache> = {}) {
    this.data = { ...this.data, ...patch, v: INSTALL_CACHE_VERSION, savedAt: Date.now() }
    const file = this.filePath
    const tmp = `${file}.tmp`
    await fs.promises.mkdir(path.dirname(file), { recursive: true })
    await fs.promises.writeFile(tmp, JSON.stringify(this.data, null, 2), 'utf-8')
    await fs.promises.rename(tmp, file)
  }
}
