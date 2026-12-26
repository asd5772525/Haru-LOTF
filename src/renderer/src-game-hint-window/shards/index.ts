import { createManager } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { PiniaMobxUtilsRenderer } from '@renderer-shared/shards/pinia-mobx-utils'
import { SettingUtilsRenderer } from '@renderer-shared/shards/setting-utils'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'

// 1.6.65：对局内提示窗口只需要窗口状态同步，不连客户端、不加载 Naive UI
const manager = createManager()

manager.use(AkariIpcRenderer)
manager.use(LoggerRenderer)
manager.use(PiniaMobxUtilsRenderer)
manager.use(SettingUtilsRenderer)
manager.use(WindowManagerRenderer)

export { manager }
