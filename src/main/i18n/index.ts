import commonZhCN from '@shared/i18n/zh-CN/common.yaml'
import mainZhCN from '@shared/i18n/zh-CN/main.yaml'
import i18next from 'i18next'

// 1.6.60：只保留简体中文资源
i18next.init({
  lng: 'zh-CN',
  debug: process.env.NODE_ENV === 'development',
  fallbackLng: 'zh-CN',
  interpolation: {
    escapeValue: false
  },
  ns: ['main', 'common'],
  defaultNS: 'main',
  resources: {
    'zh-CN': {
      main: mainZhCN,
      common: commonZhCN
    }
  }
})

export { i18next }
