import { AppColorTheme, AppThemeId } from '@shared/types/app-theme'
import {
  GlobalTheme,
  GlobalThemeOverrides,
  darkTheme,
  dateEnUS,
  dateZhCN,
  enUS,
  zhCN
} from 'naive-ui'

export const NAIVE_UI_LOCALE_MAP = {
  'zh-CN': {
    dateLocale: dateZhCN,
    locale: zhCN
  },
  en: {
    dateLocale: dateEnUS,
    locale: enUS
  }
}

/** Haru-LOTF 只保留一套深色主题 */
const GOLD = '#d4af37'
const GOLD_HOVER = '#e6c56a'
const GOLD_PRESSED = '#b8932a'

/** 黑金主题：主色金色，背景近黑 */
const DARK_OVERRIDES: GlobalThemeOverrides = {
  common: {
    primaryColor: GOLD,
    primaryColorHover: GOLD_HOVER,
    primaryColorPressed: GOLD_PRESSED,
    primaryColorSuppl: GOLD_HOVER,
    borderRadius: '6px',
    bodyColor: '#0b0b0d',
    modalColor: '#141417',
    popoverColor: '#141417',
    hoverColor: 'rgba(212, 175, 55, 0.08)',
    borderColor: 'rgba(212, 175, 55, 0.18)',
    dividerColor: 'rgba(212, 175, 55, 0.12)'
  },
  Button: {
    textColorPrimary: '#1a1408',
    textColorHoverPrimary: '#1a1408',
    textColorPressedPrimary: '#1a1408',
    textColorFocusPrimary: '#1a1408',
    fontWeight: '500'
  },
  Alert: {
    colorInfo: 'rgba(212, 175, 55, 0.07)',
    borderInfo: '1px solid rgba(212, 175, 55, 0.28)',
    iconColorInfo: GOLD,
    titleTextColorInfo: '#f3d98b'
  },
  Switch: {
    railColorActive: GOLD,
    boxShadowFocus: '0 0 0 2px rgba(212, 175, 55, 0.3)'
  },
  Tabs: {
    tabTextColorActiveLine: GOLD_HOVER,
    tabTextColorHoverLine: GOLD_HOVER,
    barColor: GOLD
  },
  Input: {
    borderHover: '1px solid rgba(212, 175, 55, 0.6)',
    borderFocus: '1px solid #d4af37',
    boxShadowFocus: '0 0 0 2px rgba(212, 175, 55, 0.18)'
  },
  Notification: {
    padding: '12px',
    titleFontSize: '13px',
    titleFontWeight: '700',
    descriptionFontSize: '13px',
    avatarSize: '20px',
    color: '#313131fa'
  },
  Card: {
    color: '#0000',
    colorModal: '#141417',
    borderColor: 'rgba(212, 175, 55, 0.2)'
  },
  Dialog: {
    color: '#141417'
  },
  Modal: {
    color: '#141417'
  },
  Dropdown: {
    color: '#1f1f1ffa'
  },
  Message: {
    colorInfo: '#18171a',
    colorSuccess: '#18171a',
    colorWarning: '#18171a',
    colorError: '#18171a',
    iconColorSuccess: GOLD
  },
  Popover: {
    color: '#1f1f1ffa',
    arrowColor: '#1f1f1ffa',
    borderColor: 'rgba(212, 175, 55, 0.3)',
    fontSize: '12px'
  },
  Menu: {
    padding: '1px'
  },
  Checkbox: {
    fontSizeSmall: '13px'
  },
  Scrollbar: {
    width: '6px'
  }
}

/**
 * 为了适配小窗口相关的 UI 组件，在这里对部分组件进行**仅尺寸**的调整
 */
const THEME_OVERRIDES_SMALL_SIZED: GlobalThemeOverrides = {
  Message: {
    padding: '4px 8px',
    fontSize: '12px',
    iconSize: '16px',
    iconMargin: '0 4px 0 0'
  }
}

export function getNaiveUiLocale(locale: string) {
  return NAIVE_UI_LOCALE_MAP[locale as keyof typeof NAIVE_UI_LOCALE_MAP] || NAIVE_UI_LOCALE_MAP.en
}

export function getNaiveUiTheme(_colorTheme?: AppColorTheme): GlobalTheme | null {
  return darkTheme
}

export function getNaiveUiThemeOverrides(_themeId?: AppThemeId, fitSmallSize = false) {
  if (fitSmallSize) {
    return Object.assign({}, DARK_OVERRIDES, THEME_OVERRIDES_SMALL_SIZED)
  }

  return DARK_OVERRIDES
}
