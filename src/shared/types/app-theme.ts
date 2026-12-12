/**
 * Haru-LOTF 只保留一套深色主题。
 * 设置里不再提供主题切换；旧配置（含从 Akari 导入的主题值）一律按深色处理。
 */

export const APP_THEME_VALUES = ['dark'] as const

export type AppThemeSetting = (typeof APP_THEME_VALUES)[number]
export type AppThemeId = 'dark'
export type AppColorTheme = 'light' | 'dark'

export function isAppThemeSetting(value: unknown): value is AppThemeSetting {
  return value === 'dark'
}

export function getThemeColorTheme(_themeId?: unknown): AppColorTheme {
  return 'dark'
}

export interface ResolvedThemeSetting {
  colorTheme: AppColorTheme
  themeId: AppThemeId
}

export function resolveThemeSetting(..._args: unknown[]): ResolvedThemeSetting {
  return { colorTheme: 'dark', themeId: 'dark' }
}
