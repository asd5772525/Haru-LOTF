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
    fontSize: '13px',
    textColor2: '#ece6d6',
    textColor3: '#8c8778',
    bodyColor: '#0b0b0d',
    modalColor: '#141310',
    popoverColor: '#16140f',
    hoverColor: 'rgba(212, 175, 55, 0.08)',
    borderColor: 'rgba(212, 175, 55, 0.18)',
    dividerColor: 'rgba(212, 175, 55, 0.12)'
  },
  Button: {
    textColorPrimary: '#1a1408',
    textColorHoverPrimary: '#1a1408',
    textColorPressedPrimary: '#1a1408',
    textColorFocusPrimary: '#1a1408',
    textColorDisabledPrimary: '#1a1408',
    fontWeight: '600'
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
    color: 'rgba(255, 255, 255, 0.03)',
    colorFocus: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(212, 175, 55, 0.18)',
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
    color: '#16140ffa'
  },
  Card: {
    color: '#0000',
    colorModal: '#141310',
    borderColor: 'rgba(212, 175, 55, 0.16)',
    borderRadius: '10px'
  },
  Dialog: {
    color: '#141310'
  },
  Modal: {
    color: '#141310'
  },
  Dropdown: {
    color: '#16140ffa'
  },
  InternalSelection: {
    color: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(212, 175, 55, 0.18)',
    borderHover: '1px solid rgba(212, 175, 55, 0.6)',
    borderActive: '1px solid #d4af37',
    borderFocus: '1px solid #d4af37',
    boxShadowFocus: '0 0 0 2px rgba(212, 175, 55, 0.18)',
    boxShadowActive: '0 0 0 2px rgba(212, 175, 55, 0.18)'
  },
  DataTable: {
    thColor: 'rgba(212, 175, 55, 0.05)',
    tdColor: 'transparent',
    tdColorHover: 'rgba(212, 175, 55, 0.05)',
    borderColor: 'rgba(212, 175, 55, 0.12)',
    thTextColor: '#c9b98a'
  },
  Tooltip: {
    color: '#16140f',
    textColor: '#ece6d6'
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
    color: '#16140ffa',
    arrowColor: '#16140ffa',
    borderColor: 'rgba(212, 175, 55, 0.35)',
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
