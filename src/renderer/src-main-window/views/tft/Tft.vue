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
      <LineupsRefresh />
    </template>
  </TabbedPage>
  <PatchNewsDrawer v-model:show="showNews" game="tft" />
  </div>
</template>

<script setup lang="ts">
import { Bookmark, ChartBar, Star, Tools, Trophy } from '@vicons/carbon'
import { ListAlt } from '@vicons/fa'

import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import TabbedPage, { TabConfig } from '@main-window/components/TabbedPage.vue'
import PatchNewsDrawer from '@main-window/views/events/PatchNewsDrawer.vue'

import AugmentRanking from './AugmentRanking.vue'
import HeroAugments from './HeroAugments.vue'
import LineupsPage from './LineupsPage.vue'
import LineupsRefresh from './LineupsRefresh.vue'
import MyLineups from './MyLineups.vue'
import TftTools from './TftTools.vue'
import { useTftPatch } from './use-tft-patch'

// 两组：选阵容（开局前 / 对局中）与工具资料。
// 原「按棋子选」「按装备选」并入「综合推荐」的模式；旧地址 /tft/owned、/tft/items 会自动跳转

const tabs: TabConfig[] = [
  { key: 'lineups', name: '阵容', icon: ListAlt, component: LineupsPage },
  { key: 'mine', name: '我的阵容', icon: Bookmark, component: MyLineups },
  // 1.6.42 强化符文榜：只在主窗口（违反 Riot 第三方政策，用户已接受）
  { key: 'augments', name: '强化', icon: ChartBar, component: AugmentRanking },
  { key: 'hero-augments', name: '英雄强化', icon: Star, component: HeroAugments },
  { key: 'tools', name: '工具资料', icon: Tools, component: TftTools }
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
