import macosTrayIcon from '@resources/iconTemplate.png?asset'
import tray16 from '@resources/tray-16.png?asset&asarUnpack'
import tray32 from '@resources/tray-32.png?asset&asarUnpack'
import trayUpdate16 from '@resources/tray-update-16.png?asset&asarUnpack'
import trayUpdate32 from '@resources/tray-update-32.png?asset&asarUnpack'
import { Menu, MenuItem, Tray, app, nativeImage } from 'electron'
import { readFileSync } from 'node:fs'
import i18next from 'i18next'

import { AppCommonMain } from '../app-common'
import type { TrayMainContext } from './context'

export class TrayMenuController {
  private _trayIcon: Tray | null = null
  /** 1.6.81：有新版本时托盘图标右上角红点 */
  private _hasUpdate = false
  private _contextMenu: Menu | null = null

  mainWindowDevTrayItem!: MenuItem
  auxWindowTrayItem!: MenuItem
  auxWindowDevTrayItem!: MenuItem
  ongoingGameWindowDevTrayItem!: MenuItem
  cdTimerWindowDevTrayItem!: MenuItem
  quitTrayItem!: MenuItem
  adjustAllWindowPositionsTrayItem!: MenuItem

  constructor(private readonly context: TrayMainContext) {}

  build() {
    const { ipc, windowManager } = this.context
    this._trayIcon = new Tray(this._createTrayIcon())

    this.auxWindowTrayItem = new MenuItem({
      label: i18next.t('tray.auxWindow'),
      type: 'normal',
      click: () => windowManager.auxWindow.showOrRestore(),
      enabled: windowManager.auxWindow.settings.enabled
    })

    this.auxWindowDevTrayItem = new MenuItem({
      id: 'aux-window-dev',
      label: i18next.t('tray.dev.toggleAuxWindowDevtools'),
      type: 'normal',
      click: () => windowManager.auxWindow.toggleDevtools(),
      enabled: windowManager.auxWindow.settings.enabled
    })

    this.mainWindowDevTrayItem = new MenuItem({
      label: i18next.t('tray.dev.toggleMainWindowDevtools'),
      type: 'normal',
      click: () => windowManager.mainWindow.toggleDevtools()
    })

    this.ongoingGameWindowDevTrayItem = new MenuItem({
      label: i18next.t('tray.dev.toggleOngoingGameWindowDevtools'),
      type: 'normal',
      click: () => windowManager.ongoingGameWindow?.toggleDevtools(),
      enabled: windowManager.ongoingGameWindow.settings.enabled
    })

    this.cdTimerWindowDevTrayItem = new MenuItem({
      label: i18next.t('tray.dev.toggleCdTimerWindowDevtools'),
      type: 'normal',
      click: () => windowManager.cdTimerWindow.toggleDevtools(),
      enabled: windowManager.cdTimerWindow.settings.enabled
    })

    this.adjustAllWindowPositionsTrayItem = new MenuItem({
      label: i18next.t('tray.adjustAllWindowPositions'),
      type: 'normal',
      click: () => {
        windowManager.mainWindow.repositionWindowIfInvisible()
        windowManager.auxWindow.repositionWindowIfInvisible()
        windowManager.ongoingGameWindow.repositionWindowIfInvisible()
        windowManager.cdTimerWindow.repositionWindowIfInvisible()
      }
    })

    this.quitTrayItem = new MenuItem({
      label: i18next.t('tray.quit'),
      type: 'normal',
      click: () => windowManager.mainWindow.close(true)
    })

    this._contextMenu = Menu.buildFromTemplate([
      {
        label: 'Haru-LOTF',
        type: 'normal',
        click: () => windowManager.mainWindow.showOrRestore()
      },
      {
        type: 'separator'
      },
      {
        label: 'Dev',
        type: 'submenu',
        submenu: Menu.buildFromTemplate([
          this.mainWindowDevTrayItem,
          this.auxWindowDevTrayItem,
          this.ongoingGameWindowDevTrayItem,
          this.cdTimerWindowDevTrayItem,
          {
            type: 'separator'
          },
          this.adjustAllWindowPositionsTrayItem
        ])
      },
      {
        type: 'separator'
      },
      this.auxWindowTrayItem,
      this.quitTrayItem
    ])

    // 全局标题栏
    if (process.platform !== 'darwin') {
      this._trayIcon.setToolTip('Haru-LOTF')
    }

    this._trayIcon.addListener('click', () => windowManager.mainWindow.showOrRestore())
    this._trayIcon.addListener('right-click', () => {
      this._trayIcon?.popUpContextMenu(this._contextMenu!)
    })

    if (process.platform === 'darwin') {
      const template = [
        new MenuItem({
          label: app.name,
          submenu: [
            {
              label: i18next.t('tray.about'),
              accelerator: 'Cmd+i',
              click: () => {
                // 这里的名称空间借用了 app-common-main
                ipc.sendEvent(AppCommonMain.id, 'show-about-akari')
                windowManager.mainWindow.showOrRestore()
              }
            },
            { type: 'separator' },
            {
              label: i18next.t('tray.settings'),
              accelerator: 'Cmd+,',
              click: () => {
                ipc.sendEvent(AppCommonMain.id, 'show-settings')
                windowManager.mainWindow.showOrRestore()
              }
            },
            { type: 'separator' },
            { role: 'quit' }
          ]
        }),
        new MenuItem({ role: 'editMenu' }),
        new MenuItem({ role: 'windowMenu' })
      ]

      Menu.setApplicationMenu(Menu.buildFromTemplate(template))
    }
  }

  rebuild() {
    this.destroyTrayIcon()
    this.build()
  }

  destroy() {
    this.destroyTrayIcon()
    Menu.setApplicationMenu(null)
  }

  destroyTrayIcon() {
    this._trayIcon?.destroy()
    this._trayIcon = null
  }

  /** 1.6.81：切换托盘红点（有新版本可下载时） */
  setUpdateDot(on: boolean) {
    if (this._hasUpdate === on) return
    this._hasUpdate = on
    if (this._trayIcon && process.platform !== 'darwin') {
      this._trayIcon.setImage(this._createTrayIcon())
    }
  }

  private _createTrayIcon() {
    if (process.platform !== 'darwin') {
      // 16px 手绘像素版 + 32px 高分屏版，系统按缩放比例挑一张
      const [p1, p2] = this._hasUpdate ? [trayUpdate16, trayUpdate32] : [tray16, tray32]
      const img = nativeImage.createFromPath(p1)
      try {
        img.addRepresentation({ scaleFactor: 2, buffer: readFileSync(p2) })
      } catch {
        // 高分屏版读不到就只用 16px
      }
      return img
    }

    const originalImage = nativeImage.createFromPath(macosTrayIcon)
    const size = originalImage.getSize()
    const aspectRatio = size.width / size.height
    const trayIcon = originalImage.resize({ width: Math.round(16 * aspectRatio), height: 16 })
    trayIcon.setTemplateImage(true)
    return trayIcon
  }
}
