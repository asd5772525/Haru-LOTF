<template>
  <!-- 阵容：全部阵容（腾讯阵容库，搜索 / 评级 / 英雄 / 收藏筛选 + 详情）与 按手上的牌（棋子、装备综合推荐） -->
  <div class="flex h-full w-full flex-col">
    <div class="mx-auto mt-4 flex w-full max-w-[980px] items-center gap-3 px-6">
      <div class="la-segmented">
        <button
          v-for="v in VIEWS"
          :key="v.key"
          class="la-segmented__item"
          :class="{ 'is-active': view === v.key }"
          :title="v.hint"
          @click="setView(v.key)"
        >
          {{ v.name }}
        </button>
      </div>
      <span class="la-meta min-w-0 flex-1 truncate text-xs">{{
        VIEWS.find((v) => v.key === view)?.hint
      }}</span>
      <button class="news-link" title="云顶之弈本版本的英雄 / 羁绊 / 装备 / 强化改动" @click="openNews">
        版本改动 →
      </button>
      <LineupsRefresh />
    </div>
    <div v-if="view !== 'hand'" class="mx-auto mt-2 w-full max-w-[980px] px-6 empty:hidden">
      <LineupAgeHint />
    </div>
    <div class="min-h-0 flex-1">
      <KeepAlive>
        <CombinedRecommend v-if="view === 'hand'" />
        <HeroPickRecommend v-else-if="view === 'hero'" />
        <LineupRanking v-else />
      </KeepAlive>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CombinedRecommend from './CombinedRecommend.vue'
import HeroPickRecommend from './HeroPickRecommend.vue'
import LineupAgeHint from './LineupAgeHint.vue'
import LineupRanking from './LineupRanking.vue'
import LineupsRefresh from './LineupsRefresh.vue'

defineOptions({ name: 'TftLineupsPage' })

const VIEWS = [
  { key: 'all', name: '全部阵容', hint: '按强度排好，点一套看节奏、站位和转型；可搜索、按评级、英雄或收藏筛选' },
  { key: 'hero', name: '按英雄选', hint: '点一个想玩的英雄，列出带他的阵容（他当主C的排前面），可直接复制阵容码' },
  { key: 'hand', name: '按手上的牌', hint: '选出手上的棋子和装备，按契合度推荐阵容' }
] as const
type View = (typeof VIEWS)[number]['key']

const route = useRoute()
const router = useRouter()
const view = ref<View>('all')

watch(
  () => route.query.view,
  (v) => {
    if (route.name === 'tft' && (v === 'all' || v === 'hand' || v === 'hero')) view.value = v
  },
  { immediate: true }
)

const openNews = () => void router.push({ name: 'events', query: { tab: 'news', game: 'tft' } })

const setView = (v: View) => {
  view.value = v
  void router.replace({ name: 'tft', params: { section: 'lineups' }, query: { view: v } })
}
</script>

<style scoped>
.news-link {
  flex-shrink: 0;
  border: 0;
  background: transparent;
  color: var(--la-gold-2);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
</style>
