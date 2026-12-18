import { describe, expect, it, vi } from 'vitest'

import {
  ADMINISTRATOR_RELAUNCH_SWITCH,
  getAdministratorRelaunchParentPid,
  isProcessAlive,
  supportsAdministratorRelaunch
} from '.'

vi.mock('electron', () => ({ app: { commandLine: { removeSwitch: vi.fn() } } }))

describe('以管理员身份重启的交接', () => {
  it('只在 Windows 上', () => {
    expect(supportsAdministratorRelaunch('win32')).toBe(true)
    expect(supportsAdministratorRelaunch('darwin')).toBe(false)
  })

  it('解析旧进程 pid', () => {
    const arg = `--${ADMINISTRATOR_RELAUNCH_SWITCH}=1234`
    expect(getAdministratorRelaunchParentPid(['a.exe', arg], 'win32', 99)).toBe(1234)
    expect(getAdministratorRelaunchParentPid(['a.exe', arg], 'linux', 99)).toBeNull()
    expect(getAdministratorRelaunchParentPid(['a.exe'], 'win32', 99)).toBeNull()
    // 自己的 pid / 非法值
    expect(
      getAdministratorRelaunchParentPid(
        ['a.exe', `--${ADMINISTRATOR_RELAUNCH_SWITCH}=99`],
        'win32',
        99
      )
    ).toBeNull()
    for (const v of ['0', '-1', 'abc', '12x', '01', '99999999999']) {
      expect(
        getAdministratorRelaunchParentPid(
          ['a.exe', `--${ADMINISTRATOR_RELAUNCH_SWITCH}=${v}`],
          'win32',
          99
        )
      ).toBeNull()
    }
  })

  it('isProcessAlive：ESRCH 视为已退出，其他错误保守视为还在', () => {
    expect(isProcessAlive(1, () => true)).toBe(true)
    expect(
      isProcessAlive(1, () => {
        throw Object.assign(new Error('x'), { code: 'ESRCH' })
      })
    ).toBe(false)
    expect(
      isProcessAlive(1, () => {
        throw Object.assign(new Error('x'), { code: 'EPERM' })
      })
    ).toBe(true)
  })
})
