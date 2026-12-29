import { AppColorTheme, AppThemeId } from '@shared/types/app-theme'
import { GlobalTheme, GlobalThemeOverrides, darkTheme, dateZhCN, zhCN } from 'naive-ui'

// 1.6.60：只保留简体中文
export const NAIVE_UI_LOCALE_MAP = {
  'zh-CN': {
    dateLocale: dateZhCN,
    locale: zhCN
  }
}

/** Haru-LOTF 只保留一套深色主题 */
const GOLD = '#c8aa6e'
const GOLD_HOVER = '#dcc28e'
const GOLD_PRESSED = '#a98a52'
const TEAL = '#0ac8b9'
const RED = '#e5484d'

/** 黑金主题：主色金色，背景近黑 */
const DARK_OVERRIDES: GlobalThemeOverrides = {
  common: {
    primaryColor: GOLD,
    primaryColorHover: GOLD_HOVER,
    primaryColorPressed: GOLD_PRESSED,
    primaryColorSuppl: GOLD_HOVER,
    borderRadius: '4px',
    borderRadiusSmall: '3px',
    fontSize: '13px',
    textColor2: '#ece6d6',
    textColor3: '#8c8778',
    errorColor: RED,
    errorColorHover: '#f06266',
    errorColorPressed: '#c63a3f',
    infoColor: '#3b82f6',
    successColor: TEAL,
    bodyColor: '#0a0e17',
    modalColor: '#0e1420',
    popoverColor: '#0f1522',
    hoverColor: 'rgba(200, 170, 110, 0.08)',
    borderColor: 'rgba(200, 170, 110, 0.18)',
    dividerColor: 'rgba(200, 170, 110, 0.12)'
  },
  Button: {
    textColorPrimary: '#1a1408',
    textColorHoverPrimary: '#1a1408',
    textColorPressedPrimary: '#1a1408',
    textColorFocusPrimary: '#1a1408',
    textColorDisabledPrimary: '#1a1408',
    // 默认（次）按钮：金线描边
    border: '1px solid rgba(200, 170, 110, 0.55)',
    borderHover: `1px solid ${GOLD}`,
    borderPressed: `1px solid ${GOLD_PRESSED}`,
    borderFocus: `1px solid ${GOLD}`,
    textColor: '#e8d3a2',
    textColorHover: '#f3e4bf',
    textColorPressed: '#f3e4bf',
    textColorFocus: '#f3e4bf',
    fontWeight: '600'
  },
  Alert: {
    colorInfo: 'rgba(200, 170, 110, 0.07)',
    borderInfo: '1px solid rgba(200, 170, 110, 0.28)',
    iconColorInfo: GOLD,
    titleTextColorInfo: '#ecd8a8'
  },
  Switch: {
    railColorActive: TEAL,
    boxShadowFocus: '0 0 0 2px rgba(10, 200, 185, 0.3)'
  },
  Tabs: {
    tabTextColorActiveLine: GOLD_HOVER,
    tabTextColorHoverLine: GOLD_HOVER,
    barColor: GOLD
  },
  Input: {
    color: 'rgba(255, 255, 255, 0.03)',
    colorFocus: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(200, 170, 110, 0.18)',
    borderHover: '1px solid rgba(200, 170, 110, 0.6)',
    borderFocus: '1px solid #c8aa6e',
    boxShadowFocus: '0 0 0 2px rgba(200, 170, 110, 0.18)'
  },
  Notification: {
    padding: '12px',
    titleFontSize: '13px',
    titleFontWeight: '700',
    descriptionFontSize: '13px',
    avatarSize: '20px',
    color: '#0f1522fa'
  },
  Card: {
    color: '#0000',
    colorModal: '#0e1420',
    borderColor: 'rgba(200, 170, 110, 0.24)',
    borderRadius: '4px'
  },
  Dialog: {
    color: '#0e1420'
  },
  Modal: {
    color: '#0e1420'
  },
  Dropdown: {
    color: '#0f1522fa'
  },
  InternalSelection: {
    color: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(200, 170, 110, 0.18)',
    borderHover: '1px solid rgba(200, 170, 110, 0.6)',
    borderActive: '1px solid #c8aa6e',
    borderFocus: '1px solid #c8aa6e',
    boxShadowFocus: '0 0 0 2px rgba(200, 170, 110, 0.18)',
    boxShadowActive: '0 0 0 2px rgba(200, 170, 110, 0.18)'
  },
  DataTable: {
    thColor: 'rgba(200, 170, 110, 0.05)',
    tdColor: 'transparent',
    tdColorHover: 'rgba(200, 170, 110, 0.05)',
    borderColor: 'rgba(200, 170, 110, 0.12)',
    thTextColor: '#c9b98a'
  },
  Tooltip: {
    color: '#0f1522',
    textColor: '#ece6d6',
    borderRadius: '4px'
  },
  Empty: {
    textColor: '#8c8778'
  },
  Message: {
    colorInfo: '#18171a',
    colorSuccess: '#18171a',
    colorWarning: '#18171a',
    colorError: '#18171a',
    iconColorSuccess: GOLD
  },
  Popover: {
    color: '#0f1522fa',
    arrowColor: '#0f1522fa',
    borderColor: 'rgba(200, 170, 110, 0.35)',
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

export function getNaiveUiLocale(_locale?: string) {
  return NAIVE_UI_LOCALE_MAP['zh-CN']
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
