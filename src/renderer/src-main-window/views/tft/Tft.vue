<template>
  <TabbedPage :icon="Trophy" title="云顶之弈" :tabs="tabs" route-name="tft" default-tab="lineups">
    <!-- 自动接受放在页头：任何标签页都能看到 -->
    <template #extra>
      <label class="flex cursor-pointer items-center gap-1.5 text-xs">
        <NSwitch
          size="small"
          :value="gameflowStore.settings.autoAcceptEnabled"
          @update:value="(val: boolean) => gameflow.setAutoAcceptEnabled(val)"
        />
        自动接受对局
      </label>
    </template>
  </TabbedPage>
</template>

<script setup lang="ts">
import { Bookmark, Collaborate, Star, Tools, Trophy } from '@vicons/carbon'
import { RecentlyViewed } from '@vicons/carbon'
import { Book, ListAlt } from '@vicons/fa'

import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { NSwitch } from 'naive-ui'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'

import CombinedRecommend from './CombinedRecommend.vue'
import HeroAugments from './HeroAugments.vue'
import ItemsTraits from './ItemsTraits.vue'
import LineupRanking from './LineupRanking.vue'
import MatchHistory from './MatchHistory.vue'
import MyLineups from './MyLineups.vue'
import TftTools from './TftTools.vue'

// 两组：选阵容（开局前 / 对局中）与工具资料。
// 原「按棋子选」「按装备选」并入「综合推荐」的模式；旧地址 /tft/owned、/tft/items 会自动跳转
const gameflow = useInstance(AutoGameflowRenderer)
const gameflowStore = useAutoGameflowStore()

const tabs: TabConfig[] = [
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
