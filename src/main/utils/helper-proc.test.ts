import os from 'node:os'
import { afterEach, describe, expect, it, vi } from 'vitest'

const execFile = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', () => ({ default: { execFile }, execFile }))

import { __resetHelpersForTest, execFileHelper, runningHelperCount, stopAllHelpers } from './helper-proc'

afterEach(() => {
  __resetHelpersForTest()
  execFile.mockReset()
})

describe('1.6.59 辅助命令不占用安装目录', () => {
  it('工作目录固定为临时目录，结束后从列表移除', async () => {
    execFile.mockImplementation((_f, _a, opts, cb) => {
      expect(opts.cwd).toBe(os.tmpdir())
      expect(opts.windowsHide).toBe(true)
      const child = { kill: vi.fn() }
      setTimeout(() => cb(null, 'ok', ''), 0)
      return child
    })
    const p = execFileHelper('tasklist.exe', ['/NH'], { cwd: 'D:\\Program Files\\Haru-LOTF' } as any)
    expect(runningHelperCount()).toBe(1)
    await expect(p).resolves.toEqual({ stdout: 'ok', stderr: '' })
    expect(runningHelperCount()).toBe(0)
  })

  it('stopAllHelpers 结束正在跑的，之后不再启动', async () => {
    const kill = vi.fn()
    execFile.mockImplementation(() => ({ kill }))
    void execFileHelper('powershell', []).catch(() => {})
    stopAllHelpers()
    expect(kill).toHaveBeenCalled()
    await expect(execFileHelper('tasklist.exe', [])).rejects.toThrow()
  })
})
