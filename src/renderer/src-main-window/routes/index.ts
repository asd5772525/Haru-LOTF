import { createRouter, createWebHashHistory } from 'vue-router'

import Aram from '@main-window/views/aram/Aram.vue'
import Events from '@main-window/views/events/Events.vue'
import Me from '@main-window/views/me/Me.vue'
import OngoingGame from '@main-window/views/ongoing-game/OngoingGame.vue'
import PlayerTabs from '@main-window/views/player-tabs/PlayerTabs.vue'
import Tft from '@main-window/views/tft/Tft.vue'
import TftMatchHistory from '@main-window/views/tft/MatchHistory.vue'
import Toolkit from '@main-window/views/toolkit/Toolkit.vue'
import { savedWorld, startRoute } from '@main-window/components/topbar/world'

// console.log(import.meta.env.BASE_URL)
const router = createRouter({
  history: createWebHashHistory(),
  // 顶层只有三处：两个世界（大乱斗 / 云顶）和「我的」。
  // 原来的战绩、当前对局、自动化、工具都收进「我的」，路由名不变，旧的跳转照样能用
  routes: [
    {
      path: '/',
      name: 'root',
      // 打开软件进上次用的世界（云顶 → 阵容）；从没用过时进「我的」。进入大乱斗 / 云顶房间时顶栏会自动切过去
      redirect: () => startRoute(savedWorld())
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
          name: 'tft-history',
          path: 'tft-history',
          component: TftMatchHistory
        },
        {
          name: 'ongoing-game',
          path: 'ongoing',
          component: OngoingGame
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

// 云顶旧页面地址（1.6.25 合并前）自动跳转到新位置
const TFT_LEGACY: Record<string, { section: string; query?: Record<string, string> } | 'me-history'> = {
  home: { section: 'lineups' },
  combined: { section: 'lineups', query: { view: 'hand' } },
  owned: { section: 'lineups', query: { view: 'hand', mode: 'owned' } },
  items: { section: 'lineups', query: { view: 'hand', mode: 'items' } },
  // 1.6.46：英雄强化 / 工具资料页签去掉，旧地址回到阵容
  reference: { section: 'lineups' },
  tools: { section: 'lineups' },
  'hero-augments': { section: 'lineups' },
  history: 'me-history'
}

router.beforeEach((to) => {
  const section = to.params.section
  if (to.name !== 'tft' || typeof section !== 'string') return true
  const target = TFT_LEGACY[section]
  if (!target) return true
  if (target === 'me-history') return { name: 'tft-history' }
  return { name: 'tft', params: { section: target.section }, query: { ...to.query, ...target.query } }
})

export { router }
