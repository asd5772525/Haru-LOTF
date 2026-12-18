import { NativeAddonBinding } from '../addon-binding'
import type {
  AkariTftWindowBinding,
  AkariToolsBinding,
  FixLeagueClientWindowConfig,
  LeagueClientWindowPlacementInfo,
  TftClickOptions,
  TftClickResult,
  TftFindResult,
  TftGrabOptions,
  TftGrabResult,
  TftNativeFailure,
  TftScreenRect,
  TftWindowFound
} from '../bindings'

export type {
  AkariTftWindowBinding,
  FixLeagueClientWindowConfig,
  LeagueClientWindowPlacementInfo,
  TftClickOptions,
  TftClickResult,
  TftFindResult,
  TftGrabOptions,
  TftGrabResult,
  TftNativeFailure,
  TftScreenRect,
  TftWindowFound
}

const TFT_WINDOW_FUNCTIONS = [
  'findTftWindow',
  'verifyTftWindow',
  'grabTftRegion',
  'clickTftWindow'
] as const

const addon = new NativeAddonBinding<AkariToolsBinding>('tools', () =>
  require('../../addons/akari-tools-win64.node')
)

export class AkariNativeTools implements AkariToolsBinding {
  load(): void {
    addon.load()
  }

  isLoaded(): boolean {
    return addon.isLoaded()
  }

  fixWindowMethodA(clientZoom: number, config: FixLeagueClientWindowConfig) {
    return addon.get().fixWindowMethodA(clientZoom, config)
  }

  isElevated(): boolean {
    return addon.get().isElevated()
  }

  getLeagueClientWindowPlacementInfo(): LeagueClientWindowPlacementInfo | null {
    return addon.get().getLeagueClientWindowPlacementInfo()
  }

  getCommandLine1(pid: number): string {
    return addon.get().getCommandLine1(pid)
  }

  getPidsByName(processName: string): number[] {
    return addon.get().getPidsByName(processName)
  }

  terminateProcess(pid: number): boolean {
    return addon.get().terminateProcess(pid)
  }

  isProcessForeground(pid: number): boolean {
    return addon.get().isProcessForeground(pid)
  }

  isProcessRunning(pid: number): boolean {
    return addon.get().isProcessRunning(pid)
  }

  /**
   * 云顶窗口函数（1.6.43）是否可用：addon 已加载且四个函数都在。
   * 旧的预编译 akari-tools-win64.node 没有这些函数，调用方据此关闭「画面点击兜底」。
   */
  hasTftWindowApi(): boolean {
    if (!addon.isLoaded()) {
      return false
    }

    const binding = addon.get()
    return TFT_WINDOW_FUNCTIONS.every((name) => typeof binding[name] === 'function')
  }

  /** 可用时返回云顶窗口函数，否则 null */
  getTftWindowApi(): AkariTftWindowBinding | null {
    if (!this.hasTftWindowApi()) {
      return null
    }

    const binding = addon.get() as AkariTftWindowBinding
    return {
      findTftWindow: (names) => binding.findTftWindow(names),
      verifyTftWindow: (hwnd, pid, rect) => binding.verifyTftWindow(hwnd, pid, rect),
      grabTftRegion: (options) => binding.grabTftRegion(options),
      clickTftWindow: (options) => binding.clickTftWindow(options)
    }
  }
}

const tools = new AkariNativeTools()

export default tools
