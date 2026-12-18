import { app } from 'electron'

/**
 * 以管理员身份重启的交接（思路来自 LeagueAkari 17178c9，fix(app-common): make Windows
 * administrator relaunch reliable，MIT）。
 *
 * 原来：elevate.exe 拉起新进程后旧进程立刻 app.exit()。新进程常常在旧进程退出前就去抢单实例锁，
 * 抢不到直接退出 —— 用户点了「以管理员身份重启」，结果两个进程都没了；旧进程 app.exit() 也不会
 * 走正常的退出流程（设置来不及落盘）。
 * 现在：新进程带 --haru-administrator-relaunch=<旧进程 pid> 启动，在抢锁之前等旧进程退出；
 * 旧进程走正常 quit。
 */
export const ADMINISTRATOR_RELAUNCH_SWITCH = 'haru-administrator-relaunch'

export function supportsAdministratorRelaunch(platform: string = process.platform) {
  return platform === 'win32'
}

export function getAdministratorRelaunchParentPid(
  argv: string[] = process.argv,
  platform: string = process.platform,
  selfPid: number = process.pid
): number | null {
  if (!supportsAdministratorRelaunch(platform)) {
    return null
  }

  const prefix = `--${ADMINISTRATOR_RELAUNCH_SWITCH}=`
  const value = argv.find((arg) => arg.startsWith(prefix))
  const pidText = value?.slice(prefix.length)
  if (!pidText || !/^[1-9]\d*$/.test(pidText)) {
    return null
  }

  const pid = Number(pidText)
  return Number.isSafeInteger(pid) && pid <= 0xffffffff && pid !== selfPid ? pid : null
}

let parentPid: number | null | undefined

function cachedParentPid() {
  if (parentPid === undefined) {
    parentPid = getAdministratorRelaunchParentPid()
  }
  return parentPid
}

export function wasRelaunchedAsAdministrator() {
  return cachedParentPid() !== null
}

/** 检查进程是否还在；kill(pid, 0) 只做探测不发信号 */
export function isProcessAlive(
  pid: number,
  kill: (pid: number, sig: number) => unknown = process.kill
) {
  try {
    kill(pid, 0)
    return true
  } catch (error) {
    // EPERM：进程存在但无权限（不会发生在提权后的进程上，保守视为存在）
    return (error as NodeJS.ErrnoException).code !== 'ESRCH'
  }
}

/**
 * 在 Electron 第一个 tick 之前同步等待旧进程退出（bootstrap 还要在 ready 之前注册协议等）。
 */
export function waitForAdministratorRelaunchParent(
  pid: number | null = cachedParentPid(),
  timeoutMs = 30_000
) {
  if (pid === null || !supportsAdministratorRelaunch()) {
    return
  }

  // 一次性的交接参数，不能被之后普通的 app.relaunch() 继续带上
  app.commandLine.removeSwitch(ADMINISTRATOR_RELAUNCH_SWITCH)
  process.argv = process.argv.filter(
    (arg) => !arg.startsWith(`--${ADMINISTRATOR_RELAUNCH_SWITCH}=`)
  )

  const deadline = performance.now() + timeoutMs
  const sleepArray = new Int32Array(new SharedArrayBuffer(4))
  while (isProcessAlive(pid)) {
    if (performance.now() >= deadline) {
      throw new Error('上一个 Haru 进程还没有退出，请先关闭它再重试。')
    }
    Atomics.wait(sleepArray, 0, 0, 50)
  }
}
