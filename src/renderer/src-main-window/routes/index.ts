import { createRouter, createWebHashHistory } from 'vue-router'

// 1.6.62：页面按需加载，没打开过的页面不占渲染进程内存、不拖慢启动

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
      // 1.6.65：指挥台
      name: 'hub',
      path: '/hub',
      component: () => import('@main-window/views/hub/Hub.vue')
    },
    {
      name: 'events',
      path: '/events',
      component: () => import('@main-window/views/events/Events.vue')
    },
    {
      name: 'aram',
      path: '/aram',
      component: () => import('@main-window/views/aram/Aram.vue')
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
      component: () => import('@main-window/views/tft/Tft.vue')
    },
    {
      path: '/me',
      component: () => import('@main-window/views/me/Me.vue'),
      children: [
        { path: '', name: 'me', redirect: { name: 'player-tabs' } },
        {
          name: 'player-tabs',
          path: 'history/:sgpServerId?/:puuid?',
          component: () => import('@main-window/views/player-tabs/PlayerTabs.vue')
        },
        {
          name: 'tft-history',
          path: 'tft-history',
          component: () => import('@main-window/views/tft/MatchHistory.vue')
        },
        {
          name: 'ongoing-game',
          path: 'ongoing',
          component: () => import('@main-window/views/ongoing-game/OngoingGame.vue')
        },
        {
          name: 'toolkit',
          path: 'toolkit/:section?',
          component: () => import('@main-window/views/toolkit/Toolkit.vue')
        }
      ]
    }
  ]
})

// 云顶旧页面地址（1.6.25 合并前）自动跳转到新位置
const TFT_LEGACY: Record<
  string,
  { section: string; query?: Record<string, string> } | 'me-history'
> = {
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
  return {
    name: 'tft',
    params: { section: target.section },
    query: { ...to.query, ...target.query }
  }
})

export { router }
