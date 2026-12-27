import type { AkariReleaseArtifact } from '@shared/shards/akari-api'
import { describe, expect, it } from 'vitest'

import {
  APP_ONLY_UPDATE_SCRIPT,
  createAppOnlyUpdaterArguments,
  explainAppOnlyUpdateLog,
  isAppOnlyUpdateBlocked
} from './app-only-updater'
import { findAppOnlyArtifact, resolveSelfUpdateReleaseInfo } from './release-info'

function artifact(fileName: string, contentType = 'application/gzip'): AkariReleaseArtifact {
  return {
    platform: 'win32',
    arch: 'x64',
    fileName,
    size: 1,
    contentType,
    sha256: 'abc',
    downloadUrl: `https://example.com/${fileName}`
  }
}

describe('app-only update (1.6.62)', () => {
  const full = artifact('haru-lotf-win-x64-1.6.62.7z', 'application/x-7z-compressed')
  const app = artifact('haru-lotf-win-x64-1.6.62-app-electron41.9.2.tar.gz')

  it('picks the app-only package only when the Electron version matches', () => {
    expect(findAppOnlyArtifact([full, app], '41.9.2')).toBe(app)
    expect(findAppOnlyArtifact([full, app], '41.9.3')).toBeNull()
    expect(findAppOnlyArtifact([full, app], undefined)).toBeNull()
  })

  it('never treats the app-only package as the full package', () => {
    const info = resolveSelfUpdateReleaseInfo(
      { version: '1.6.62', publishedAt: '', description: '', artifacts: [app, full] },
      '1.6.61',
      { platform: 'win32', arch: 'x64', electronVersion: '41.9.2' }
    )
    expect(info?.artifact).toBe(full)
    expect(info?.appArtifact).toBe(app)
  })

  it('has no app-only package when there is no full package', () => {
    const info = resolveSelfUpdateReleaseInfo(
      { version: '1.6.62', publishedAt: '', description: '', artifacts: [app] },
      '1.6.61',
      { platform: 'win32', arch: 'x64', electronVersion: '41.9.2' }
    )
    expect(info?.isUpdateSupported).toBe(false)
    expect(info?.appArtifact).toBeNull()
  })

  it('blocks the app-only package for a version that failed before', () => {
    expect(isAppOnlyUpdateBlocked('1.6.62\r\n', '1.6.62')).toBe(true)
    expect(isAppOnlyUpdateBlocked('1.6.61', '1.6.62')).toBe(false)
    expect(isAppOnlyUpdateBlocked(null, '1.6.62')).toBe(false)
  })

  it('passes every script parameter', () => {
    const args = createAppOnlyUpdaterArguments({
      scriptPath: 'C:\\t\\s.ps1',
      archivePath: 'C:\\a b\\x.tar.gz',
      targetPath: 'C:\\Program Files\\Haru-LOTF',
      waitPid: 42,
      executable: 'Haru-LOTF.exe',
      failFlagPath: 'C:\\d\\flag',
      version: '1.6.62',
      logFilePath: 'C:\\d\\log'
    })
    expect(args).toContain('-File')
    expect(args[args.indexOf('-WaitPid') + 1]).toBe('42')
    expect(args[args.indexOf('-Target') + 1]).toBe('C:\\Program Files\\Haru-LOTF')
    for (const name of ['Archive', 'Target', 'WaitPid', 'Exe', 'FailFlag', 'Version', 'LogFile']) {
      expect(APP_ONLY_UPDATE_SCRIPT).toContain(`$${name}`)
      expect(args).toContain(`-${name}`)
    }
  })

  it('keeps the script ASCII-only', () => {
    expect(/^[\x00-\x7f]*$/.test(APP_ONLY_UPDATE_SCRIPT)).toBe(true)
  })
})

describe('1.6.66 explainAppOnlyUpdateLog', () => {
  it('reads the last run for this version', () => {
    expect(explainAppOnlyUpdateLog(null, '1.6.66')).toContain('没有运行')
    expect(explainAppOnlyUpdateLog('[t] app-only update to 1.6.65 started\n', '1.6.66')).toContain(
      '没有运行'
    )
    const ok =
      '[t] app-only update to 1.6.66 started\n[t] package extracted\n[t] app-only update applied\n'
    expect(explainAppOnlyUpdateLog(ok, '1.6.66')).toBeNull()
    const busy =
      '[t] app-only update to 1.6.66 started\n[t] app-only update failed: move old resources failed (files in use?): Access denied\n'
    expect(explainAppOnlyUpdateLog(busy, '1.6.66')).toContain('文件被占用')
    // 旧的失败、新的成功 → 以最后一次为准
    expect(explainAppOnlyUpdateLog(busy + ok, '1.6.66')).toBeNull()
    expect(explainAppOnlyUpdateLog('[t] app-only update to 1.6.66 started\n', '1.6.66')).toBe(
      '更新中途被中断'
    )
  })
})

describe('app-only update script (1.6.70)', () => {
  it('kills a hung main process and leftovers, and uses the pre-extracted package', () => {
    expect(APP_ONLY_UPDATE_SCRIPT).toContain('Stop-Process -Id $WaitPid -Force')
    expect(APP_ONLY_UPDATE_SCRIPT).toContain('killing leftovers')
    expect(APP_ONLY_UPDATE_SCRIPT).toContain('using pre-extracted package')
    expect(/[^\x00-\x7f]/.test(APP_ONLY_UPDATE_SCRIPT)).toBe(false)
  })
})
