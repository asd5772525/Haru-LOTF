import type { AxiosInstance } from 'axios'

import type { AkariApiMain } from '../akari-api'
import type { AppCommonMain } from '../app-common'
import type { AkariIpcMain } from '../ipc'
import type { AkariLogger } from '../logger-factory'
import type { MobxUtilsMain } from '../mobx-utils'
import type { SelfUpdateSettings, SelfUpdateState } from './state'

export const SELF_UPDATE_MAIN_NAMESPACE = 'self-update-main'

export const DOWNLOAD_DIR_NAME = 'NewUpdates'
export const UPDATE_EXECUTABLE_NAME = 'akari-updater.exe'
export const NEW_VERSION_FLAG = 'NEW_VERSION_FLAG'
/** 1.6.62：小更新包应用失败时由更新脚本写入（内容是失败的版本号），这个版本改走完整包 */
export const APP_ONLY_UPDATE_FAILED_FLAG = 'APP_ONLY_UPDATE_FAILED'
/** 1.6.70：已启动小更新包脚本（内容 = 目标版本） */
export const APP_ONLY_UPDATE_PENDING_FLAG = 'APP_ONLY_UPDATE_PENDING'
export const APP_ONLY_UPDATE_SCRIPT_NAME = 'haru-app-update.ps1'
export const EXECUTABLE_NAME = 'Haru-LOTF.exe'
export const UPDATE_PROGRESS_UPDATE_INTERVAL = 200
export const UPDATE_CHECK_INTERVAL = 4 * 60 * 60 * 1000
export const PLATFORM_UNSUPPORTED_REASON = 'platform-unsupported'

export interface SelfUpdateMainContext {
  namespace: string
  settings: SelfUpdateSettings
  state: SelfUpdateState
  logger: AkariLogger
  appCommon: AppCommonMain
  ipc: AkariIpcMain
  mobxUtils: MobxUtilsMain
  akariApi: AkariApiMain
  httpClient: AxiosInstance
}

export type SelfUpdateActionResult =
  { result: 'ok' } | { result: 'no-op' } | { result: 'failed'; reason: string }
