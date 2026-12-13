<template>
  <!-- 页名由顶栏的「云顶之弈」承担，这里只留标签 -->
  <TabbedPage
    :icon="Trophy"
    title="云顶之弈"
    hide-title
    :tabs="tabs"
    route-name="tft"
    default-tab="lineups"
  />
</template>

<script setup lang="ts">
import { Bookmark, Star, Tools, Trophy } from '@vicons/carbon'
import { ListAlt } from '@vicons/fa'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'

import HeroAugments from './HeroAugments.vue'
import LineupsPage from './LineupsPage.vue'
import MyLineups from './MyLineups.vue'
import TftTools from './TftTools.vue'

// 两组：选阵容（开局前 / 对局中）与工具资料。
// 原「按棋子选」「按装备选」并入「综合推荐」的模式；旧地址 /tft/owned、/tft/items 会自动跳转

const tabs: TabConfig[] = [
  { key: 'lineups', name: '阵容', icon: ListAlt, component: LineupsPage },
  { key: 'mine', name: '我的阵容', icon: Bookmark, component: MyLineups },
  { key: 'hero-augments', name: '英雄强化', icon: Star, component: HeroAugments },
  { key: 'tools', name: '工具资料', icon: Tools, component: TftTools }
]
</script>
