import commonZhCN from '@shared/i18n/zh-CN/common.yaml'
import automationZhCN from '@shared/i18n/zh-CN/renderer/automation.yaml'
import auxWindowZhCN from '@shared/i18n/zh-CN/renderer/aux-window.yaml'
import cdTimerZhCN from '@shared/i18n/zh-CN/renderer/cd-timer.yaml'
import gameAssetsZhCN from '@shared/i18n/zh-CN/renderer/game-assets.yaml'
import leagueClientZhCN from '@shared/i18n/zh-CN/renderer/league-client.yaml'
import matchCardZhCN from '@shared/i18n/zh-CN/renderer/match-card.yaml'
import notificationsZhCN from '@shared/i18n/zh-CN/renderer/notifications.yaml'
import ongoingGameZhCN from '@shared/i18n/zh-CN/renderer/ongoing-game.yaml'
import opggZhCN from '@shared/i18n/zh-CN/renderer/opgg.yaml'
import playerZhCN from '@shared/i18n/zh-CN/renderer/player.yaml'
import rankedZhCN from '@shared/i18n/zh-CN/renderer/ranked.yaml'
import settingsZhCN from '@shared/i18n/zh-CN/renderer/settings.yaml'
import shellZhCN from '@shared/i18n/zh-CN/renderer/shell.yaml'
import toolkitZhCN from '@shared/i18n/zh-CN/renderer/toolkit.yaml'
import i18next from 'i18next'

function mergeRendererResources(...resources: Record<string, unknown>[]) {
  const merged: Record<string, unknown> = {}

  for (const resource of resources) {
    for (const [key, value] of Object.entries(resource)) {
      if (key in merged) {
        throw new Error(`Duplicate renderer i18n root: ${key}`)
      }

      merged[key] = value
    }
  }

  return merged
}

const rendererZhCN = mergeRendererResources(
  shellZhCN,
  settingsZhCN,
  automationZhCN,
  leagueClientZhCN,
  rankedZhCN,
  matchCardZhCN,
  playerZhCN,
  toolkitZhCN,
  gameAssetsZhCN,
  ongoingGameZhCN,
  auxWindowZhCN,
  opggZhCN,
  cdTimerZhCN,
  notificationsZhCN
)

// 1.6.60：只保留简体中文资源
i18next.init({
  lng: 'zh-CN',
  fallbackLng: 'zh-CN',
  debug: import.meta.env.DEV,
  interpolation: {
    escapeValue: false
  },
  ns: ['renderer', 'common'],
  defaultNS: 'renderer',
  resources: {
    'zh-CN': {
      renderer: rendererZhCN,
      common: commonZhCN
    }
  }
})

export { i18next }
