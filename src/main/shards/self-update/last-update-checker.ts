import { app } from 'electron'
import ofs from 'node:original-fs'
import path from 'node:path'
import { gte, valid } from 'semver'

import { explainAppOnlyUpdateLog } from './app-only-updater'
import {
  APP_ONLY_UPDATE_FAILED_FLAG,
  NEW_VERSION_FLAG,
  type SelfUpdateMainContext
} from './context'
import { shouldRunSelfUpdateLifecycle } from './platform'

export class LastUpdateChecker {
  constructor(private readonly _context: SelfUpdateMainContext) {}

  async check() {
    if (!shouldRunSelfUpdateLifecycle()) {
      return
    }

    const { logger, state } = this._context
    const newVersionFlagPath = path.join(app.getPath('userData'), NEW_VERSION_FLAG)

    logger.info(`Checking auto-update result`, newVersionFlagPath)

    try {
      await ofs.promises.access(newVersionFlagPath)
    } catch {
      return
    }

    try {
      const targetVersion = JSON.parse(
        await ofs.promises.readFile(newVersionFlagPath, {
          encoding: 'utf-8'
        })
      )

      if (valid(targetVersion)) {
        if (gte(app.getVersion(), targetVersion)) {
          logger.info(
            `Looks like it has been successfully updated`,
            targetVersion,
            newVersionFlagPath
          )
          state.setLastUpdateSucceeded(true)
        } else {
          logger.info(`Last auto-update seems to have failed`, targetVersion, newVersionFlagPath)
          state.setLastUpdateSucceeded(false)
          state.setLastUpdateFailure({
            version: targetVersion,
            reason: await this._failureReason(targetVersion)
          })
        }
      } else {
        logger.warn('Update flag is not a normal version number', targetVersion)
      }

      await ofs.promises.unlink(newVersionFlagPath)
    } catch (error) {
      logger.warn('Error checking update flag', error)
    }
  }

  /**
   * 1.6.66：小更新包有自己的日志；有失败标记说明走的是小更新包，读日志给出原因。
   * 走完整包（akari-updater）时没有日志可读，只说没装上。
   */
  private async _failureReason(version: string) {
    const userData = app.getPath('userData')
    const flag = await ofs.promises
      .readFile(path.join(userData, APP_ONLY_UPDATE_FAILED_FLAG), 'utf8')
      .catch(() => null)
    const log = await ofs.promises
      .readFile(path.join(userData, 'app-only-update.log'), 'utf8')
      .catch(() => null)
    const usedAppOnly =
      (flag !== null && flag.trim() === version) || !!log?.includes(`to ${version} started`)
    if (!usedAppOnly) return '更新程序没有完成（可能被安全软件拦截，或安装目录没有写入权限）'
    return explainAppOnlyUpdateLog(log, version) ?? '更新程序没有完成'
  }
}
