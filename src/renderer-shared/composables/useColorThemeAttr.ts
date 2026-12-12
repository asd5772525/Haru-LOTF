import { AppColorTheme } from '@shared/types/app-theme'
import { MaybeRefOrGetter, watchEffect } from 'vue'

/** 只有深色主题：始终写入 dark，参数保留以兼容调用处 */
export function useColorThemeAttr(
  _colorTheme?: MaybeRefOrGetter<AppColorTheme>,
  _themeId?: unknown
) {
  watchEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark')
    document.documentElement.setAttribute('data-theme-id', 'dark')
    document.documentElement.style.setProperty('color-scheme', 'dark')
  })
}
