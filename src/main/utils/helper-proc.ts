/**
 * 1.6.59：后台辅助命令（tasklist / powershell / reg）统一从这里跑。
 *
 * 1.6.55 起云顶进程每 2.5 秒查一次，退出时常有一个 powershell / tasklist 还没结束。
 * 子进程默认继承本程序的工作目录（安装目录），在线更新替换安装目录时就会报
 * 「另一个程序正在使用此文件 (os error 32)」。所以：
 *  1. 工作目录改成系统临时目录，不再占用安装目录；
 *  2. 记下所有还在跑的子进程，退出前 / 启动更新程序前全部结束。
 */
import cp, { type ChildProcess, type ExecFileOptions } from 'node:child_process'
import os from 'node:os'

const running = new Set<ChildProcess>()
let stopped = false

export function helperCwd() {
  return os.tmpdir()
}

export function execFileHelper(
  file: string,
  args: readonly string[],
  options: ExecFileOptions = {}
): Promise<{ stdout: string; stderr: string }> {
  if (stopped) return Promise.reject(new Error('app is quitting'))
  return new Promise((resolve, reject) => {
    const child = cp.execFile(
      file,
      args,
      { windowsHide: true, ...options, cwd: helperCwd(), encoding: 'utf8' },
      (error, stdout, stderr) => {
        running.delete(child)
        if (error) reject(error)
        else resolve({ stdout: String(stdout), stderr: String(stderr) })
      }
    )
    running.add(child)
  })
}

/** 正在跑的辅助子进程数（测试 / 日志用） */
export function runningHelperCount() {
  return running.size
}

/** 退出前 / 更新前调用：之后不再启动新的辅助命令，并结束还在跑的 */
export function stopAllHelpers() {
  stopped = true
  for (const c of running) {
    try {
      c.kill()
    } catch {
      // 已经退出
    }
  }
  running.clear()
}

/** 仅测试用 */
export function __resetHelpersForTest() {
  stopped = false
  running.clear()
}
