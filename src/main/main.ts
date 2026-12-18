import 'reflect-metadata'

import { app, dialog } from 'electron'

import { waitForAdministratorRelaunchParent } from './administrator-relaunch'
import { bootstrap } from './bootstrap'

function start() {
  // 以管理员身份重启时，等旧进程退出后再抢单实例锁（LeagueAkari 17178c9）
  try {
    waitForAdministratorRelaunchParent()
  } catch (error) {
    dialog.showErrorBox('Haru：以管理员身份重启失败', String((error as Error)?.message ?? error))
    app.exit(1)
    return
  }

  if (app.requestSingleInstanceLock()) {
    bootstrap()
  } else {
    app.quit()
  }
}

start()
