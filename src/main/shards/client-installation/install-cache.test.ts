import { describe, expect, it } from 'vitest'

import {
  INSTALL_CACHE_VERSION,
  emptyInstallCache,
  parseInstallCache,
  scansNeeded,
  validateInstallCache
} from './install-cache'

const full = () => ({
  ...emptyInstallCache(),
  savedAt: 123,
  tencentInstallationPath: 'D:\\WeGameApps\\英雄联盟',
  tclsExecutablePath: 'D:\\WeGameApps\\英雄联盟\\Launcher\\Client.exe',
  weGameLauncherExecutablePath: 'D:\\WeGameApps\\英雄联盟\\WeGameLauncher\\launcher.exe',
  weGameExecutablePath: 'C:\\Program Files (x86)\\WeGame\\wegame.exe',
  resolvedWeGameExe: 'C:\\Program Files (x86)\\WeGame\\wegame.exe',
  leagueClientExecutablePaths: ['D:\\WeGameApps\\英雄联盟\\LeagueClient\\LeagueClient.exe']
})

describe('install cache', () => {
  it('parse：格式 / 版本不对当作没缓存，字段清洗', () => {
    expect(parseInstallCache(null)).toBeNull()
    expect(parseInstallCache('not json')).toBeNull()
    expect(parseInstallCache(JSON.stringify({ v: 999 }))).toBeNull()
    const c = parseInstallCache(
      JSON.stringify({
        v: INSTALL_CACHE_VERSION,
        savedAt: 5,
        tencentInstallationPath: 'D:\\x',
        tclsExecutablePath: 42,
        leagueClientExecutablePaths: ['a', 1, '']
      })
    )!
    expect(c.tencentInstallationPath).toBe('D:\\x')
    expect(c.tclsExecutablePath).toBeNull()
    expect(c.leagueClientExecutablePaths).toEqual(['a'])
    expect(c.savedAt).toBe(5)
  })

  it('全部有效：不需要扫描', async () => {
    const { valid, invalid } = await validateInstallCache(full(), async () => true)
    expect(invalid).toEqual([])
    expect(valid).toEqual(full())
    expect(scansNeeded(true, invalid)).toEqual({
      tencent: false,
      wegameReg: false,
      league: false,
      wegameResolve: false
    })
  })

  it('失效条目置空，只重扫对应的那组', async () => {
    const gone = new Set(['C:\\Program Files (x86)\\WeGame\\wegame.exe'])
    const { valid, invalid } = await validateInstallCache(full(), async (p) => !gone.has(p))
    expect(valid.weGameExecutablePath).toBeNull()
    expect(valid.resolvedWeGameExe).toBeNull()
    expect(valid.tencentInstallationPath).toBe(full().tencentInstallationPath)
    expect(invalid).toEqual(['resolvedWeGameExe', 'weGameExecutablePath'])
    expect(scansNeeded(true, invalid)).toEqual({
      tencent: false,
      wegameReg: true,
      league: false,
      wegameResolve: true
    })
  })

  it('客户端列表里有失效项 → 重扫 league；null 条目不算失效', async () => {
    const c = { ...full(), tclsExecutablePath: null }
    c.leagueClientExecutablePaths = ['A', 'B']
    const { valid, invalid } = await validateInstallCache(c, async (p) => p !== 'B')
    expect(valid.leagueClientExecutablePaths).toEqual(['A'])
    expect(invalid).toEqual(['leagueClientExecutablePaths'])
    expect(scansNeeded(true, invalid).league).toBe(true)
    expect(scansNeeded(true, invalid).tencent).toBe(false)
  })

  it('没有缓存：全量扫描', () => {
    expect(scansNeeded(false, [])).toEqual({
      tencent: true,
      wegameReg: true,
      league: true,
      wegameResolve: true
    })
  })
})
