import { i18next } from '@main/i18n'
import { verifySha256 } from '@main/utils/file-hash'
import { stopAllHelpers } from '@main/utils/helper-proc'
import icon from '@resources/HARU_ICON.ico?asset'
import updateExecutablePath from '@resources/akari-updater.exe?asset'
import type { AkariReleaseArtifact } from '@shared/shards/akari-api'
import type { SelfUpdateReleaseInfo } from '@shared/shards/self-update'
import { formatError } from '@shared/utils/errors'
import { AxiosResponse } from 'axios'
import { Notification, app } from 'electron'
import cp from 'node:child_process'
import ofs from 'node:original-fs'
import path from 'node:path'
import { Readable, pipeline } from 'node:stream'

import {
  APP_ONLY_UPDATE_SCRIPT,
  createAppOnlyUpdaterArguments,
  isAppOnlyUpdateBlocked,
  preExtractAppOnlyPackage
} from './app-only-updater'
import {
  APP_ONLY_UPDATE_FAILED_FLAG,
  APP_ONLY_UPDATE_PENDING_FLAG,
  APP_ONLY_UPDATE_SCRIPT_NAME,
  DOWNLOAD_DIR_NAME,
  EXECUTABLE_NAME,
  NEW_VERSION_FLAG,
  PLATFORM_UNSUPPORTED_REASON,
  type SelfUpdateActionResult,
  type SelfUpdateMainContext,
  UPDATE_EXECUTABLE_NAME,
  UPDATE_PROGRESS_UPDATE_INTERVAL
} from './context'
import {
  shouldApplyDownloadedUpdate,
  shouldDownloadUpdateArchive,
  shouldLaunchUpdaterOnQuit
} from './platform'
import { createApplyUpdaterArguments } from './updater-command'

/** 下载完成到自动关闭的间隔，留时间看到提示 */
const AUTO_QUIT_DELAY_MS = 3000

interface UpdateJob {
  abortController: AbortController
  canceled: boolean
}

const UPDATE_CANCELED_ERROR_NAME = 'Canceled'

function createUpdateCanceledError() {
  const error = new Error('Download canceled')
  error.name = UPDATE_CANCELED_ERROR_NAME
  return error
}

function isUpdateCanceledError(error: unknown) {
  return error instanceof Error && error.name === UPDATE_CANCELED_ERROR_NAME
}

const USE_APP_ONLY_UPDATE = false

export class SelfUpdateExecutor {
  private _updateOnQuitFn: (() => Promise<void>) | null = null
  private _updateCancelFn: (() => void) | null = null
  private _currentJob: UpdateJob | null = null

  constructor(private readonly _context: SelfUpdateMainContext) {}

  async start(release: SelfUpdateReleaseInfo): Promise<SelfUpdateActionResult> {
    if (!shouldDownloadUpdateArchive() || !shouldApplyDownloadedUpdate()) {
      this._context.logger.info('Skip self-update download and apply on unsupported platform', {
        platform: process.platform
      })
      this._context.state.setUpdateProgressInfo(null)
      return { result: 'failed', reason: PLATFORM_UNSUPPORTED_REASON }
    }

    const artifact = release.artifact
    if (!artifact) {
      this._context.logger.warn('Release has no supported Windows x64 7z artifact', {
        version: release.version
      })
      this._context.state.setUpdateProgressInfo(null)
      return { result: 'failed', reason: PLATFORM_UNSUPPORTED_REASON }
    }

    if (
      this._context.state.updateProgressInfo &&
      (this._context.state.updateProgressInfo.phase === 'downloading' ||
        this._context.state.updateProgressInfo.phase === 'waiting-for-restart')
    ) {
      return { result: 'no-op' }
    }

    // 1.6.60：Release 没有提供 SHA256 时拒绝自动更新（原来是跳过校验直接装；程序以管理员权限运行，宁可不更新）
    if (!artifact.sha256) {
      this._context.logger.warn('Release artifact has no SHA256 digest, refusing to self-update')
      return { result: 'failed', reason: 'missing-sha256' }
    }

    const job = this._createJob()
    // 1.6.74：小更新包（1.6.62 起用 PowerShell 脚本替换 resources）在不少电脑上被安全软件拦截，
    // 表现为「关闭后没反应」。改回 1.6.61 及以前一直正常的完整包 + 自带更新程序。
    // 小更新包代码保留，USE_APP_ONLY_UPDATE 打开即可恢复。
    const appArtifact =
      USE_APP_ONLY_UPDATE && release.appArtifact?.sha256
        ? await this._pickAppOnlyArtifact(release)
        : null

    try {
      // 1.6.62：Electron 版本没变时先试小更新包（只换 resources），失败再走完整包
      if (appArtifact && (await this._tryAppOnlyUpdate(appArtifact, release.version, job))) {
        return { result: 'ok' }
      }

      const downloadPath = await this._downloadUpdate(artifact.downloadUrl, artifact.fileName, job)
      // 校验 GitHub Release 提供的 SHA256，防止下载损坏或被篡改
      const verified = await verifySha256(downloadPath, artifact.sha256)
      if (!verified.ok) {
        await ofs.promises.rm(downloadPath, { force: true }).catch(() => {})
        throw new Error(
          `更新包校验失败（SHA256 不一致，期望 ${artifact.sha256}，实际 ${verified.actual}），已删除，请重试`
        )
      }
      if (verified.checked) {
        this._context.logger.info(`Update archive SHA256 verified: ${verified.actual}`)
      }
      await this._spawnUpdaterOnQuit(downloadPath, release.version, job)

      return { result: 'ok' }
    } catch (error) {
      if (this._isJobCanceled(job) || isUpdateCanceledError(error)) {
        this._context.state.setUpdateProgressInfo(null)
        return { result: 'ok' }
      }

      if (this._context.state.updateProgressInfo?.phase !== 'download-failed') {
        this._setDownloadFailed(artifact.size)
        this._context.ipc.sendEvent(
          this._context.namespace,
          'error-download-update',
          formatError(error)
        )
      }

      this._context.logger.warn('Self-update process failed', error)
      return { result: 'failed', reason: formatError(error) }
    } finally {
      if (
        this._currentJob === job &&
        this._context.state.updateProgressInfo?.phase !== 'waiting-for-restart'
      ) {
        this._currentJob = null
      }
    }
  }

  private async _pickAppOnlyArtifact(release: SelfUpdateReleaseInfo) {
    const a = release.appArtifact
    if (!a || !a.sha256) {
      return null
    }

    const flag = await ofs.promises
      .readFile(path.join(app.getPath('userData'), APP_ONLY_UPDATE_FAILED_FLAG), 'utf8')
      .catch(() => null)
    // 1.6.66：上次这个版本没装上（脚本没跑起来时不会写失败标记）也改走完整包
    const lastFailed = this._context.state.lastUpdateFailure?.version === release.version
    if (isAppOnlyUpdateBlocked(flag, release.version) || lastFailed) {
      this._context.logger.info(
        `App-only update for ${release.version} failed before, using full package`
      )
      return null
    }

    return a
  }

  /** 返回 true 表示小更新包已下载校验完毕、等待退出后应用；false 表示应改走完整包 */
  private async _tryAppOnlyUpdate(artifact: AkariReleaseArtifact, version: string, job: UpdateJob) {
    try {
      const downloadPath = await this._downloadUpdate(
        artifact.downloadUrl,
        artifact.fileName,
        job,
        false
      )
      const verified = await verifySha256(downloadPath, artifact.sha256!)
      if (!verified.ok) {
        await ofs.promises.rm(downloadPath, { force: true }).catch(() => {})
        throw new Error(`App-only package SHA256 mismatch: ${verified.actual}`)
      }
      this._context.logger.info(`App-only update package SHA256 verified: ${verified.actual}`)
      await this._spawnUpdaterOnQuit(downloadPath, version, job, 'app-only')
      return true
    } catch (error) {
      if (this._isJobCanceled(job) || isUpdateCanceledError(error)) {
        throw error
      }

      this._context.logger.warn('App-only update failed, falling back to full package', error)
      return false
    }
  }

  cancel(): SelfUpdateActionResult {
    if (!shouldApplyDownloadedUpdate()) {
      this._context.state.setUpdateProgressInfo(null)
      return { result: 'failed', reason: PLATFORM_UNSUPPORTED_REASON }
    }

    this._cancelCurrentJob()

    if (this._updateCancelFn) {
      try {
        this._updateCancelFn()
      } catch (error) {
        this._context.ipc.sendEvent(
          this._context.namespace,
          'error-cancel-update',
          formatError(error)
        )
        this._context.logger.warn(`Failed to cancel update task`, error)
      }
    }

    this._context.state.setUpdateProgressInfo(null)
    return { result: 'ok' }
  }

  private _updaterLaunched = false

  async runUpdateOnQuit() {
    // 1.6.70：before-quit 和 onDispose 都会调用，只启动一次
    if (this._updaterLaunched && this._updateOnQuitFn) return
    if (!shouldLaunchUpdaterOnQuit(app.isPackaged)) {
      if (this._updateOnQuitFn) {
        this._context.logger.info('Skip launching updater outside a packaged Windows build', {
          isPackaged: app.isPackaged,
          platform: process.platform
        })
      }

      this.cancel()
      return
    }

    if (this._updateOnQuitFn) {
      this._updaterLaunched = true
      await this._updateOnQuitFn()
    }
  }

  cancelIfNotWaitingForRestart() {
    if (this._context.state.updateProgressInfo?.phase !== 'waiting-for-restart') {
      this.cancel()
    }
  }

  private _createJob(): UpdateJob {
    const job = {
      abortController: new AbortController(),
      canceled: false
    }

    this._currentJob = job
    this._updateCancelFn = null
    return job
  }

  private _cancelCurrentJob() {
    if (!this._currentJob || this._currentJob.canceled) {
      return
    }

    this._currentJob.canceled = true
    this._currentJob.abortController.abort()
  }

  private _isJobCanceled(job: UpdateJob) {
    return job.canceled || this._currentJob !== job || job.abortController.signal.aborted
  }

  private _setDownloadFailed(fileSize: number) {
    this._context.state.setUpdateProgressInfo({
      phase: 'download-failed',
      downloadingProgress: 0,
      averageDownloadSpeed: 0,
      downloadTimeLeft: -1,
      fileSize
    })
  }

  private async _downloadUpdate(
    downloadUrl: string,
    filename: string,
    job: UpdateJob,
    reportErrors = true
  ) {
    if (!shouldDownloadUpdateArchive()) {
      this._context.logger.info('Skip update archive download on unsupported platform', {
        platform: process.platform
      })
      this._context.state.setUpdateProgressInfo(null)
      throw new Error(PLATFORM_UNSUPPORTED_REASON)
    }

    const { state, logger, ipc, httpClient, namespace } = this._context

    state.setUpdateProgressInfo({
      phase: 'downloading',
      downloadingProgress: 0,
      averageDownloadSpeed: 0,
      downloadTimeLeft: -1,
      fileSize: 0
    })

    let resp: AxiosResponse<Readable>
    try {
      resp = await httpClient.get<Readable>(downloadUrl, {
        responseType: 'stream',
        signal: job.abortController.signal
      })
      logger.info(`Connected, downloading update from: ${downloadUrl}, filename: ${filename}`)
    } catch (error) {
      if (this._isJobCanceled(job)) {
        state.setUpdateProgressInfo(null)
        ipc.sendEvent(namespace, 'cancel-download-update')
        throw createUpdateCanceledError()
      }

      logger.warn(`Failed to download update`, error)
      if (reportErrors) {
        this._setDownloadFailed(0)
        ipc.sendEvent(namespace, 'error-download-update', formatError(error))
      }
      throw error
    }

    const totalLength = Number(resp.headers['content-length']) || -1

    state.setUpdateProgressInfo({
      phase: 'downloading',
      downloadingProgress: 0,
      averageDownloadSpeed: 0,
      downloadTimeLeft: -1,
      fileSize: totalLength
    })

    const appDir = app.getPath('userData')
    const downloadDir = path.join(appDir, DOWNLOAD_DIR_NAME)
    const downloadPath = path.join(downloadDir, filename)

    await ofs.promises.mkdir(downloadDir, { recursive: true })

    const now = Date.now()

    let totalDownloaded = 0
    let downloadStartTime = now
    let lastUpdateProgressTime = now

    const asyncTask = new Promise<string>((resolve, reject) => {
      const writer = ofs.createWriteStream(downloadPath)

      this._updateCancelFn = () => {
        job.canceled = true
        job.abortController.abort()
        const error = createUpdateCanceledError()
        resp.data.destroy(error)
        writer.close()
        logger.info(`Cancelled downloading update ${downloadPath}`)
      }

      const updateProgress = (nowTime: number, completed = false) => {
        const elapsedMs = Math.max(1, nowTime - downloadStartTime)
        const averageSpeed = (totalDownloaded / elapsedMs) * 1e3
        const hasKnownTotalLength = totalLength > 0
        const progress = hasKnownTotalLength
          ? Math.min(1, totalDownloaded / totalLength)
          : completed
            ? 1
            : 0
        const timeSecondsLeft =
          hasKnownTotalLength && averageSpeed > 0
            ? Math.max(0, (totalLength - totalDownloaded) / averageSpeed)
            : -1

        state.setUpdateProgressInfo({
          phase: 'downloading',
          downloadingProgress: progress,
          averageDownloadSpeed: averageSpeed,
          downloadTimeLeft: timeSecondsLeft,
          fileSize: totalLength
        })
      }

      resp.data.on('data', (chunk) => {
        totalDownloaded += chunk.length

        const now = Date.now()
        if (now - lastUpdateProgressTime >= UPDATE_PROGRESS_UPDATE_INTERVAL) {
          lastUpdateProgressTime = now
          updateProgress(now)
        }
      })

      resp.data.on('end', () => {
        updateProgress(Date.now(), true)
      })

      pipeline(resp.data, writer, (error) => {
        if (error || this._isJobCanceled(job)) {
          const finalError = this._isJobCanceled(job)
            ? createUpdateCanceledError()
            : error || createUpdateCanceledError()

          if (isUpdateCanceledError(finalError)) {
            state.setUpdateProgressInfo(null)
            ipc.sendEvent(namespace, 'cancel-download-update')
          } else {
            if (reportErrors) {
              this._setDownloadFailed(totalLength)
              ipc.sendEvent(namespace, 'error-download-update', formatError(finalError))
            }
            logger.warn(`Failed to download or write update file ${formatError(finalError)}`)
          }

          ofs.promises
            .rm(downloadPath, { force: true })
            .catch((error) => logger.warn(`Failed to remove update archive ${downloadPath}`, error))
            .finally(() => reject(finalError))
        } else {
          logger.info(`Downloaded and wrote to: ${downloadPath}`)
          resolve(downloadPath)
        }

        this._updateCancelFn = null
      })
    })

    return asyncTask
  }

  private async _spawnUpdaterOnQuit(
    archivePath: string,
    newVersion: string,
    job: UpdateJob,
    kind: 'full' | 'app-only' = 'full'
  ) {
    if (!shouldApplyDownloadedUpdate()) {
      this._context.logger.info('Skip update archive apply on unsupported platform', {
        platform: process.platform
      })
      this._context.state.setUpdateProgressInfo(null)
      throw new Error(PLATFORM_UNSUPPORTED_REASON)
    }

    if (this._isJobCanceled(job)) {
      throw createUpdateCanceledError()
    }

    const { logger, appCommon, state } = this._context
    const copiedExecutablePath = path.join(
      app.getPath('temp'),
      kind === 'full' ? UPDATE_EXECUTABLE_NAME : APP_ONLY_UPDATE_SCRIPT_NAME
    )

    if (kind === 'full') {
      logger.info(
        'Writing update executable',
        updateExecutablePath.replace('app.asar', 'app.asar.unpacked'),
        copiedExecutablePath
      )

      await ofs.promises.copyFile(
        updateExecutablePath.replace('app.asar', 'app.asar.unpacked'),
        copiedExecutablePath
      )
    } else {
      logger.info('Writing app-only update script', copiedExecutablePath)
      await ofs.promises.writeFile(copiedExecutablePath, APP_ONLY_UPDATE_SCRIPT, 'utf8')
      // 1.6.70：程序还开着时就把更新包解压到安装目录下的临时目录，退出后脚本只需改名，几秒完成
      await preExtractAppOnlyPackage(
        archivePath,
        path.dirname(app.getPath('exe')),
        logger,
        newVersion
      )
    }

    if (this._isJobCanceled(job)) {
      await ofs.promises.rm(copiedExecutablePath, { force: true, recursive: true })
      throw createUpdateCanceledError()
    }

    const appExePath = app.getPath('exe')
    const appDir = path.dirname(appExePath)

    if (this._updateOnQuitFn) {
      logger.info(`Previous update task exists, removing previous task`)
    }

    logger.info(
      `Adding exit task: update process ${copiedExecutablePath}: ${archivePath} -> ${appDir}, executable: ${EXECUTABLE_NAME}`
    )

    this._createNotification(
      i18next.t('appName', { ns: 'common' }),
      i18next.t('self-update-main.updateOnQuit')
    )

    const updateOnQuitFn = async () => {
      // 1.6.59：先结束还在跑的 tasklist / powershell，免得它们占着安装目录
      stopAllHelpers()
      const c =
        kind === 'full'
          ? cp.spawn(
              copiedExecutablePath,
              createApplyUpdaterArguments({
                locale: appCommon.settings.locale,
                archivePath,
                targetPath: appDir
              }),
              {
                detached: true,
                stdio: 'ignore',
                cwd: app.getPath('temp')
              }
            )
          : cp.spawn(
              'powershell.exe',
              createAppOnlyUpdaterArguments({
                scriptPath: copiedExecutablePath,
                archivePath,
                targetPath: appDir,
                waitPid: process.pid,
                executable: EXECUTABLE_NAME,
                failFlagPath: path.join(app.getPath('userData'), APP_ONLY_UPDATE_FAILED_FLAG),
                version: newVersion,
                logFilePath: path.join(app.getPath('userData'), 'app-only-update.log')
              }),
              {
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
                cwd: app.getPath('temp')
              }
            )

      logger.info(`Command: ${c.spawnargs.join(' ')}`)

      c.unref()

      if (kind === 'app-only') {
        // 1.6.70：记下「这次用的是小更新包」，脚本根本没跑起来时下次也能改走完整包
        await ofs.promises
          .writeFile(path.join(app.getPath('userData'), APP_ONLY_UPDATE_PENDING_FLAG), newVersion)
          .catch(() => {})
      }

      await ofs.promises.writeFile(
        path.join(app.getPath('userData'), NEW_VERSION_FLAG),
        JSON.stringify(newVersion)
      )
    }

    this._updateOnQuitFn = updateOnQuitFn

    state.setUpdateProgressInfo({
      phase: 'waiting-for-restart',
      downloadingProgress: 1,
      averageDownloadSpeed: 0,
      downloadTimeLeft: 0,
      fileSize: 0
    })

    // 下载完直接关闭应用执行更新（更新程序带 --launch，装完会自动重新打开）
    this._scheduleAutoQuit(job)

    this._updateCancelFn = () => {
      job.canceled = true
      job.abortController.abort()

      ofs.promises.rm(copiedExecutablePath, { force: true, recursive: true }).catch((error) => {
        logger.warn(`Failed to remove update script ${copiedExecutablePath}`, error)
      })

      ofs.promises.rm(archivePath, { recursive: true, force: true }).catch((error) => {
        logger.warn(`Failed to remove update archive ${archivePath}`, error)
      })

      this._updateCancelFn = null
      this._updateOnQuitFn = null
      if (this._autoQuitTimer) {
        clearTimeout(this._autoQuitTimer)
        this._autoQuitTimer = null
      }
      if (this._currentJob === job) {
        this._currentJob = null
      }
      state.setUpdateProgressInfo(null)

      logger.info(
        `Cancelling exit update task`,
        `Deleting update script ${copiedExecutablePath}`,
        `Deleting update archive ${archivePath}`
      )
    }
  }

  private _autoQuitTimer: NodeJS.Timeout | null = null

  private _scheduleAutoQuit(job: UpdateJob) {
    if (!shouldLaunchUpdaterOnQuit(app.isPackaged)) return
    if (this._autoQuitTimer) clearTimeout(this._autoQuitTimer)
    this._context.logger.info(`Update downloaded, quitting in ${AUTO_QUIT_DELAY_MS} ms to apply`)
    this._autoQuitTimer = setTimeout(() => {
      this._autoQuitTimer = null
      // 用户在倒计时里取消了更新就不关
      if (job.canceled || this._updateOnQuitFn === null) return
      if (this._context.state.updateProgressInfo?.phase !== 'waiting-for-restart') return
      app.quit()
    }, AUTO_QUIT_DELAY_MS)
  }

  private _createNotification(title = 'Haru-LOTF', text: string) {
    const notification = new Notification({
      title,
      body: text,
      icon
    })

    notification.show()
  }
}
