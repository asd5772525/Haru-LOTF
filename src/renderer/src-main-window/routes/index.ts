import { createRouter, createWebHashHistory } from 'vue-router'

import Aram from '@main-window/views/aram/Aram.vue'
import Automation from '@main-window/views/automation/Automation.vue'
import Events from '@main-window/views/events/Events.vue'
import Me from '@main-window/views/me/Me.vue'
import OngoingGame from '@main-window/views/ongoing-game/OngoingGame.vue'
import PlayerTabs from '@main-window/views/player-tabs/PlayerTabs.vue'
import Tft from '@main-window/views/tft/Tft.vue'
import Toolkit from '@main-window/views/toolkit/Toolkit.vue'

// console.log(import.meta.env.BASE_URL)
const router = createRouter({
  history: createWebHashHistory(),
  // 顶层只有三处：两个世界（大乱斗 / 云顶）和「我的」。
  // 原来的战绩、当前对局、自动化、工具都收进「我的」，路由名不变，旧的跳转照样能用
  routes: [
    {
      path: '/',
      name: 'root',
      // 打开软件默认进「我的」；进入大乱斗 / 云顶房间时顶栏会自动切过去
      redirect: { name: 'player-tabs' }
    },
    {
      name: 'events',
      path: '/events',
      component: Events
    },
    {
      name: 'aram',
      path: '/aram',
      component: Aram
    },
    {
      // 原「英雄数据」页并入大乱斗
      name: 'opgg',
      path: '/opgg',
      redirect: { name: 'aram' }
    },
    {
      name: 'tft',
      path: '/tft/:section?',
      component: Tft
    },
    {
      path: '/me',
      component: Me,
      children: [
        { path: '', name: 'me', redirect: { name: 'player-tabs' } },
        {
          name: 'player-tabs',
          path: 'history/:sgpServerId?/:puuid?',
          component: PlayerTabs
        },
        {
          name: 'ongoing-game',
          path: 'ongoing',
          component: OngoingGame
        },
        {
          name: 'automation',
          path: 'automation/:section?',
          component: Automation
        },
        {
          name: 'toolkit',
          path: 'toolkit/:section?',
          component: Toolkit
        }
      ]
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
