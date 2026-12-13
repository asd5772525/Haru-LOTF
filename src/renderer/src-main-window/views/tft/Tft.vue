<template>
  <!-- 页名由顶栏的「云顶之弈」承担，这里只留标签 -->
  <TabbedPage
    :icon="Trophy"
    title="云顶之弈"
    hide-title
    :tabs="tabs"
    route-name="tft"
    default-tab="home"
  />
</template>

<script setup lang="ts">
import { Bookmark, Collaborate, Home, Star, Tools, Trophy } from '@vicons/carbon'
import { RecentlyViewed } from '@vicons/carbon'
import { Book, ListAlt } from '@vicons/fa'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'

import CombinedRecommend from './CombinedRecommend.vue'
import TftHome from './TftHome.vue'
import HeroAugments from './HeroAugments.vue'
import ItemsTraits from './ItemsTraits.vue'
import LineupRanking from './LineupRanking.vue'
import MatchHistory from './MatchHistory.vue'
import MyLineups from './MyLineups.vue'
import TftTools from './TftTools.vue'

// 两组：选阵容（开局前 / 对局中）与工具资料。
// 原「按棋子选」「按装备选」并入「综合推荐」的模式；旧地址 /tft/owned、/tft/items 会自动跳转

const tabs: TabConfig[] = [
  { key: 'home', name: '首页', icon: Home, component: TftHome, group: '选阵容' },
  { key: 'lineups', name: '阵容推荐', icon: ListAlt, component: LineupRanking, group: '选阵容' },
  {
    key: 'combined',
    name: '综合推荐',
    icon: Collaborate,
    component: CombinedRecommend,
    group: '选阵容'
  },
  { key: 'mine', name: '我的阵容', icon: Bookmark, component: MyLineups, group: '选阵容' },
  {
    key: 'hero-augments',
    name: '英雄强化',
    icon: Star,
    component: HeroAugments,
    group: '工具资料'
  },
  { key: 'tools', name: '小工具', icon: Tools, component: TftTools, group: '工具资料' },
  {
    key: 'history',
    name: '战绩',
    icon: RecentlyViewed,
    component: MatchHistory,
    group: '工具资料'
  },
  { key: 'reference', name: '资料', icon: Book, component: ItemsTraits, group: '工具资料' }
]
</script>
