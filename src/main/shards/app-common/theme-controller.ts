import { i18next } from '@main/i18n'
import { nativeTheme } from 'electron'

import type { AppCommonMainContext } from './context'

export class AppCommonThemeController {
  constructor(private readonly context: AppCommonMainContext) {}

  watch() {
    this._watchLocale()
    this._watchTheme()
    this._watchNativeTheme()
  }

  private _watchLocale() {
    this.context.mobxUtils.reaction(
      () => this.context.settings.locale,
      (locale) => {
        i18next.changeLanguage(locale)
      },
      { fireImmediately: true }
    )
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
