import { createRouter, createWebHashHistory } from 'vue-router'

import Automation from '@main-window/views/automation/Automation.vue'
import OngoingGame from '@main-window/views/ongoing-game/OngoingGame.vue'
import OpggPage from '@main-window/views/opgg/OpggPage.vue'
import PlayerTabs from '@main-window/views/player-tabs/PlayerTabs.vue'
import Tft from '@main-window/views/tft/Tft.vue'
import Toolkit from '@main-window/views/toolkit/Toolkit.vue'

// console.log(import.meta.env.BASE_URL)
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'root',
      redirect: { name: 'player-tabs' }
    },
    {
      name: 'player-tabs',
      path: '/player-tabs/:sgpServerId?/:puuid?',
      component: PlayerTabs
    },
    {
      name: 'ongoing-game',
      path: '/ongoing-game',
      component: OngoingGame
    },
    {
      name: 'toolkit',
      path: '/toolkit/:section?',
      component: Toolkit
    },
    {
      name: 'opgg',
      path: '/opgg',
      component: OpggPage
    },
    {
      name: 'tft',
      path: '/tft/:section?',
      component: Tft
    },
    {
      name: 'automation',
      path: '/automation/:section?',
      component: Automation
    }
  ]
})

// 云顶「按棋子选 / 按装备选」已并入「综合推荐」的模式，旧地址自动跳转
export const TFT_LEGACY_SECTIONS: Record<string, string> = { owned: 'owned', items: 'items' }

router.beforeEach((to) => {
  const section = to.params.section
  if (to.name === 'tft' && typeof section === 'string' && TFT_LEGACY_SECTIONS[section]) {
    return {
      name: 'tft',
      params: { section: 'combined' },
      query: { ...to.query, mode: TFT_LEGACY_SECTIONS[section] }
    }
  }
  return true
})

export { router }
