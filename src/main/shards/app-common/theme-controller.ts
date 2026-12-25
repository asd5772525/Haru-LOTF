import { nativeTheme } from 'electron'

import type { AppCommonMainContext } from './context'

export class AppCommonThemeController {
  constructor(private readonly context: AppCommonMainContext) {}

  watch() {
    this._watchTheme()
    this._watchNativeTheme()
  }

  private _watchTheme() {
    // 只有深色主题
    nativeTheme.themeSource = 'dark'
  }

  private _watchNativeTheme() {
    nativeTheme.on('updated', () => {
      this.context.state.setShouldUseDarkColors(nativeTheme.shouldUseDarkColors)
    })

    this.context.state.setShouldUseDarkColors(nativeTheme.shouldUseDarkColors)
  }
}
