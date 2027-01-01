import { comparer } from 'mobx'

import type { TrayMainContext } from './context'
import type { TrayMenuController } from './tray-menu-controller'

export class TrayStateWatcher {
  constructor(
    private readonly context: TrayMainContext,
    private readonly menuController: TrayMenuController
  ) {}

  watch() {
    this._watchAuxWindow()
    this._watchUpdate()
  }

  /** 1.6.81：有新版本时托盘图标换成带红点的版本 */
  private _watchUpdate() {
    const { mobxUtils, selfUpdate } = this.context
    mobxUtils.reaction(
      () => !!selfUpdate.state.releaseInfo?.isNew,
      (isNew) => this.menuController.setUpdateDot(isNew),
      { fireImmediately: true }
    )
  }

  private _watchAuxWindow() {
    const { mobxUtils, windowManager } = this.context

    mobxUtils.reaction(
      () => [windowManager.auxWindow.settings.enabled, windowManager.auxWindow.state.ready],
      ([enabled, ready]) => {
        if (enabled && ready) {
          this.menuController.auxWindowDevTrayItem.enabled = true
          this.menuController.auxWindowTrayItem.enabled = true
        } else {
          this.menuController.auxWindowDevTrayItem.enabled = false
          this.menuController.auxWindowTrayItem.enabled = false
        }
      },
      { fireImmediately: true, equals: comparer.shallow }
    )
  }
}
