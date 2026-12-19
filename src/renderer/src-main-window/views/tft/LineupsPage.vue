<template>
  <!--
    阵容（1.6.36 紧凑版）：一行工具条 = 视图分段 + 搜索 + 评级 / 英雄·来源 / 收藏 / 隐藏旧版本胶囊 + 右侧「数据状态」胶囊。
    说明和提示都收进「数据状态」浮层；版本改动、获取最新在页签行右侧。
  -->
  <div ref="rootEl" class="flex h-full w-full min-w-0 flex-col overflow-hidden">
    <div class="la-page lp-bar">
      <div class="la-segmented shrink-0">
        <button
          v-for="v in VIEWS"
          :key="v.key"
          type="button"
          class="la-segmented__item"
          :class="{ 'is-active': view === v.key }"
          v-tip="{ title: v.name, body: v.hint }"
          @click="setView(v.key)"
        >
          {{ v.name }}
        </button>
      </div>

      <template v-if="view === 'all' || view === 'meta'">
        <NInput
          v-model:value="lineupKeyword"
          size="small"
          clearable
          :placeholder="view === 'meta' ? '搜索阵容 / 英雄' : '搜索阵容名 / 英雄'"
          class="lp-search"
        >
          <template #prefix><span class="la-meta">⌕</span></template>
        </NInput>
        <div class="flex shrink-0 items-center gap-1">
          <button
            v-for="q in ['S', 'A'] as const"
            :key="q"
            type="button"
            class="la-chip la-chip--round"
            :class="{ 'is-on': lineupQuality === q }"
            v-tip="`只看 ${q} 及以上`"
            @click="lineupQuality = lineupQuality === q ? 'all' : q"
          >
            {{ q }}
          </button>
        </div>
        <span v-if="view === 'all'" class="lp-sep" />
        <NPopover v-if="view === 'all'" trigger="click" placement="bottom-start">
          <template #trigger>
            <button type="button" class="la-chip" :class="{ 'is-on': extraCount > 0 }">
              {{ extraLabel }}
              <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden="true">
                <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </button>
          </template>
          <div class="flex w-[240px] flex-col gap-2 py-1">
            <NSelect
              v-model:value="lineupHeroFilter"
              size="small"
              filterable
              clearable
              placeholder="按英雄找阵容"
              :options="heroOptions"
            />
            <NSelect
              v-model:value="lineupAuthorFilter"
              size="small"
              filterable
              clearable
              placeholder="按来源（公众号 / 主播）"
              :options="authorOptions"
            />
          </div>
        </NPopover>
        <button
          v-if="view === 'all'"
          type="button"
          class="la-chip"
          :class="{ 'is-on': lineupOnlyFavorites }"
          v-tip="'只看收藏的阵容（下榜的收藏也能复制阵容码）'"
          @click="lineupOnlyFavorites = !lineupOnlyFavorites"
        >
          {{ lineupOnlyFavorites ? '★' : '☆' }} 收藏 {{ snapshots.size }}
        </button>
        <button
          v-if="view === 'all'"
          type="button"
          class="la-chip"
          :class="{ 'is-on': hideStaleLineups }"
          v-tip="'隐藏早于当前云顶版本上线的阵容'"
          @click="hideStaleLineups = !hideStaleLineups"
        >
          隐藏旧版本<template v-if="staleCount"> {{ staleCount }}</template>
        </button>
      </template>
      <span v-else class="la-meta min-w-0 flex-1 truncate text-xs">{{ VIEWS.find((v) => v.key === view)?.hint }}</span>

      <span class="flex-1" />
      <LineupDataStatus v-if="view !== 'meta'" :compact="barWidth < 1600" />
    </div>
    <!-- 1.6.46：英雄强化（原单独页签）收成一个可折叠板块 -->
    <HeroAugments />
    <div class="min-h-0 flex-1">
      <KeepAlive>
        <MetaLineups v-if="view === 'meta'" />
        <CombinedRecommend v-else-if="view === 'hand'" />
        <HeroPickRecommend v-else-if="view === 'hero'" />
        <LineupRanking v-else />
      </KeepAlive>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { extraFilterCount } from '@shared/tft/lineup-filter'
import { shopChampions } from '@shared/tft/tencent-data'
import { useElementSize } from '@vueuse/core'
import { NInput, NPopover, NSelect } from 'naive-ui'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CombinedRecommend from './CombinedRecommend.vue'
import HeroAugments from './HeroAugments.vue'
import HeroPickRecommend from './HeroPickRecommend.vue'
import LineupDataStatus from './LineupDataStatus.vue'
import LineupRanking from './LineupRanking.vue'
import MetaLineups from './MetaLineups.vue'
import { useFavorites } from './use-favorites'
import { useLineupFreshness } from './use-lineup-freshness'
import {
  lineupAuthorFilter,
  lineupHeroFilter,
  lineupKeyword,
  lineupOnlyFavorites,
  lineupQuality
} from './use-lineup-filters'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'TftLineupsPage' })

const VIEWS = [
  {
    key: 'meta',
    name: '高分段',
    hint: '国服掌盟大师以上（样本不足时钻石以上）本版本统计：按均名 / 前四 / 吃鸡收缩打分分 S/A/B/C，今天的数据标上升 / 下降'
  },
  { key: 'all', name: '专家推荐', hint: '腾讯阵容库里各公众号 / 主播的攻略：当前版本全部，标更新日期；有前中期过渡、运营思路和视频' },
  { key: 'hero', name: '按英雄选', hint: '点一个想玩的英雄，列出带他的阵容（他当主C的排前面），可直接复制阵容码' },
  { key: 'hand', name: '按手上的牌', hint: '选了什么就按什么算：只选棋子 = 按棋子，只选装备 = 按装备，都选 = 综合' }
] as const
type View = (typeof VIEWS)[number]['key']

const route = useRoute()
const router = useRouter()
const view = ref<View>('meta')

const rootEl = ref<HTMLElement>()
const { width: barWidth } = useElementSize(rootEl)

watch(
  () => route.query.view,
  (v) => {
    if (route.name === 'tft' && (v === 'meta' || v === 'all' || v === 'hand' || v === 'hero')) view.value = v
  },
  { immediate: true }
)

const setView = (v: View) => {
  view.value = v
  void router.replace({ name: 'tft', params: { section: 'lineups' }, query: { view: v } })
}

const { chess, lineups, chessById } = useTftData()
const { snapshots } = useFavorites()
const { freshness, hideStaleLineups } = useLineupFreshness()
const staleCount = computed(() => lineups.value.filter((l) => freshness(l.updatedAt).stale).length)

const heroOptions = computed(() =>
  shopChampions(chess.value)
    .slice()
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh'))
    .map((c) => ({ label: `${c.name}（${c.cost}费）`, value: c.heroId }))
)
const authorOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const l of lineups.value) if (l.author) counts.set(l.author, (counts.get(l.author) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
    .map(([a, n]) => ({ label: `${a}（${n}）`, value: a }))
})
const extraCount = computed(() =>
  extraFilterCount({ heroId: lineupHeroFilter.value, author: lineupAuthorFilter.value })
)
const extraLabel = computed(() => {
  const parts: string[] = []
  if (lineupHeroFilter.value) parts.push(chessById.value.get(lineupHeroFilter.value)?.name ?? '英雄')
  if (lineupAuthorFilter.value) parts.push(lineupAuthorFilter.value)
  return parts.length ? parts.join(' · ') : '英雄 / 来源'
})
</script>

<style scoped>
.lp-bar {
  /* 和下面列表 + 右侧详情栏同宽（两栏时详情栏贴右边） */
  max-width: none;
  min-width: 0;
  display: flex;
  /* 1.6.49：Windows 字体更宽，1460 宽时一行放不下会把整页撑宽 → 放不下就折到第二行 */
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-height: 44px;
  padding-top: 10px;
  padding-bottom: 6px;
  flex-shrink: 0;
}
.lp-search {
  width: 200px !important;
  flex-shrink: 1;
  min-width: 120px;
}
.lp-sep {
  width: 1px;
  height: 18px;
  background: var(--la-hairline);
  flex-shrink: 0;
}
.lp-bar .la-chip {
  flex-shrink: 0;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
