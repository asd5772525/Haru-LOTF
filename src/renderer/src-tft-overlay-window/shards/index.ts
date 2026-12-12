import { createManager } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { PiniaMobxUtilsRenderer } from '@renderer-shared/shards/pinia-mobx-utils'
import { SettingUtilsRenderer } from '@renderer-shared/shards/setting-utils'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'

// 小窗只需要窗口设置同步（阵容快照、透明度、穿透），不连接客户端、不读游戏
const manager = createManager()

manager.use(AkariIpcRenderer)
manager.use(LoggerRenderer)
manager.use(PiniaMobxUtilsRenderer)
manager.use(SettingUtilsRenderer)
manager.use(WindowManagerRenderer)

export { manager }
