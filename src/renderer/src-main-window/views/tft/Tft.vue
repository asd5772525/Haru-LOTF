<template>
  <!-- 页名由顶栏的「云顶之弈」承担，这里只留标签 -->
  <div class="h-full">
  <TabbedPage
    :icon="Trophy"
    title="云顶之弈"
    hide-title
    :tabs="tabs"
    route-name="tft"
    default-tab="lineups"
  >
    <!-- 页面级操作放页签行右侧：版本改动（右侧抽屉，不跳出云顶）、获取最新 -->
    <template #extra>
      <button
        type="button"
        class="haru-subnav__action"
        v-tip="'云顶之弈本版本的英雄 / 羁绊 / 装备 / 强化改动'"
        @click="showNews = true"
      >
        版本改动<b v-if="patchVersion">{{ patchVersion }}</b> ›
      </button>
      <!-- 1.6.47：「获取最新」只刷阵容数据；强化页有自己的「刷新」，这里不再放两个刷新 -->
      <LineupsRefresh v-if="route.params.section !== 'augments'" />
    </template>
  </TabbedPage>
  <PatchNewsDrawer v-model:show="showNews" game="tft" />
  </div>
</template>

<script setup lang="ts">
import { Bookmark, ChartBar, Trophy } from '@vicons/carbon'
import { ListAlt } from '@vicons/fa'

import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'
import PatchNewsDrawer from '@main-window/views/events/PatchNewsDrawer.vue'

import AugmentRanking from './AugmentRanking.vue'
import LineupsPage from './LineupsPage.vue'
import LineupsRefresh from './LineupsRefresh.vue'
import MyLineups from './MyLineups.vue'
import { useTftPatch } from './use-tft-patch'

// 阵容 / 我的阵容 / 强化。
// 原「按棋子选」「按装备选」并入「综合推荐」的模式；旧地址 /tft/owned、/tft/items 会自动跳转

const tabs: TabConfig[] = [
  { key: 'lineups', name: '阵容', icon: ListAlt, component: LineupsPage },
  { key: 'mine', name: '我的阵容', icon: Bookmark, component: MyLineups },
  // 1.6.42 强化符文榜：只在主窗口（违反 Riot 第三方政策，用户已接受）
  { key: 'augments', name: '强化', icon: ChartBar, component: AugmentRanking }
  // 1.6.46：「英雄强化」收进「阵容」页的折叠板块；「工具资料」去掉（升级 / 卡池概率提示移到置顶小窗）
]

const showNews = ref(false)
const { result: patchResult } = useTftPatch()
const patchVersion = computed(() => patchResult.value?.patch?.version ?? '')

// 旧链接 ?news=1 也打开抽屉
const route = useRoute()
const router = useRouter()
watch(
  () => route.query.news,
  (v) => {
    if (route.name === 'tft' && v) {
      showNews.value = true
      const { news: _n, ...rest } = route.query
      void router.replace({ query: rest })
    }
  },
  { immediate: true }
)
</script>
