<template>
  <!--
    1.6.42 高分段推荐：掌盟「胜率阵容」大师以上（样本不足退钻石以上）按版本统计，贝叶斯收缩打分分 S/A/B/C；
    当天数据算上升 / 下降。宽屏右侧详情（等级分布、主C 毕业装、站位、过渡），窄屏行内展开。
  -->
  <div ref="rootEl" class="ml" :class="{ 'is-split': wide }">
    <NScrollbar class="ml__list">
      <div ref="innerEl" class="la-page ml__inner">
        <div class="ml-status" :class="{ 'is-stale': stale }" :title="statusTitle">
          <i class="la-dot" :class="stale ? 'is-warn' : result ? 'is-ok' : ''" />
          <template v-if="result">
            <span>{{ result.sourceLabel }} · {{ result.tierLabel }}</span>
            <span>统计 {{ result.statDate || '—' }}<template v-if="result.period"> · 版本 {{ result.period }}</template></span>
            <span>样本 {{ result.sample.toLocaleString('zh-CN') }} 场</span>
            <span v-if="result.trendDate">趋势取 {{ result.trendDate }} 当天</span>
            <span v-if="result.fromCache" class="ml-warn">刷新失败，显示缓存</span>
            <span v-else-if="stale" class="ml-warn">数据超过 48 小时</span>
          </template>
          <span v-else-if="loading">正在获取高分段数据…</span>
          <span v-else>还没有高分段数据</span>
          <span class="flex-1" />
          <button type="button" class="la-chip" :disabled="loading" @click="load(true)">
            {{ loading ? '获取中…' : '刷新' }}
          </button>
        </div>
        <div v-if="error && !metaLineups.length" class="ml-err">
          高分段数据获取失败：{{ error }}。下面「专家推荐」里的攻略照常可用。
        </div>
        <div v-if="result?.source === 'metatft'" class="ml-note">
          国服掌盟暂时拿不到，当前是 MetaTFT 外服大师以上数据，外服版本可能领先国服（例如 19.2b 热修）。
        </div>

        <div v-if="loading && !metaLineups.length" class="py-10 text-center"><NSpin /></div>
        <EmptyState v-else-if="!filtered.length && result" kind="nodata" title="没有匹配的阵容" size="sm" />

        <!-- 1.6.81 B7 表格（和专家推荐同一套列）：强度评级 / 阵容名 / 棋子头像 / 均名 / 前四 / 吃鸡 / 核心羁绊 / 核心装备 / 操作 -->
        <div v-if="filtered.length" class="lt-head lt-grid" :style="gridStyle">
          <span>强度评级</span><span>阵容名</span><span>棋子头像</span>
          <span class="ml-num">均名</span><span class="ml-num">前四</span><span class="ml-num">吃鸡</span>
          <span v-if="showTraits">核心羁绊</span><span v-if="showItems">核心装备</span>
          <span class="lt-c-act">操作</span>
        </div>
        <div class="lt-list">
          <div
            v-for="l in filtered"
            :key="l.id"
            class="lt-row"
            :class="{ 'is-selected': selected?.id === l.id }"
            @click="openDetail(l)"
          >
            <div class="lt-grid" :style="gridStyle">
              <div class="lt-c-tier ml-tier">
                <span class="ml-rank">{{ l.meta.rank }}</span>
                <TierBadge :tier="l.meta.tier" :size="34" />
              </div>
              <div class="lt-c-name">
                <div class="lt-name">
                  <span class="lt-name__t" :title="l.name">{{ l.name }}</span>
                  <img
                    v-if="l.meta.trend === 'up' || l.meta.trend === 'down'"
                    class="ml-trend"
                    :src="l.meta.trend === 'up' ? badgeUp : badgeDown"
                    :alt="l.meta.trend === 'up' ? '上升' : '下降'"
                    v-tip="trendTip(l)"
                    draggable="false"
                  />
                </div>
                <div class="lt-tags">
                  <TempoBadge :lineup="l" />
                  <span class="ml-games">{{ l.meta.stats.games.toLocaleString('zh-CN') }} 场</span>
                  <span
                    v-if="l.meta.guide"
                    class="ml-guide"
                    v-tip="`提示借用攻略：${l.meta.guide.name}`"
                    >有攻略</span
                  >
                </div>
              </div>
              <div class="lt-c-heroes">
                <TftChampionAvatar
                  v-for="h in l.heroes"
                  :key="h.heroId"
                  class="lt-av"
                  :champion="chessById.get(h.heroId)"
                  :fallback="h.heroId"
                  :size="avatarSize"
                  :star="h.star >= 3 ? 3 : undefined"
                  :star-row="false"
                  :carry="h.heroId === l.meta.carryHeroId"
                />
              </div>
              <span class="ml-num ml-num--v">{{ l.meta.stats.avgRank.toFixed(2) }}</span>
              <span class="ml-num ml-num--v">{{ pct(l.meta.stats.top4) }}</span>
              <span class="ml-num ml-num--v">{{ pct(l.meta.stats.top1) }}</span>
              <CoreTraits v-if="showTraits" :lineup="l" :max="4" />
              <CoreItems v-if="showItems" :items="carryItems(l)" />
              <div class="lt-c-act" @click.stop>
                <CopyButton
                  label="复制"
                  done-label="✓"
                  hint="复制阵容码，到云顶「阵容规划器」粘贴"
                  :action="() => copyQuiet(l.heroes.map((h) => h.heroId))"
                />
                <NPopover trigger="click" placement="bottom-end" :show-arrow="false">
                  <template #trigger>
                    <button type="button" class="lt-ib" v-tip="'更多'" aria-label="更多">⋯</button>
                  </template>
                  <div class="lt-more">
                    <OverlayButton :lineup="l" size="small" />
                    <NButton size="small" @click="openDetail(l)">查看详情</NButton>
                  </div>
                </NPopover>
              </div>
            </div>
          </div>
        </div>
        <div v-if="dropped > 0" class="la-meta mt-2 truncate text-xs">
          另有 {{ dropped }} 套含棋子表里找不到的棋子（新版本数据还没同步），已隐藏。
        </div>
      </div>
    </NScrollbar>

    <!-- 宽（≥1240）：右侧详情栏；窄：从右侧滑出的抽屉。统计块（等级分布、主C 装备）放在详情头部下面 -->
    <aside v-if="wide" class="ml__side">
      <div class="ml__side-box">
        <LineupSidePanel v-if="selected" :lineup="selected" :tier="selected.meta.tier" :routes="false">
          <template #top>
            <MetaStatsBlock
              :lineup="selected"
              :loading="detailLoading.has(selected.meta.key)"
              class="mt-3"
            />
          </template>
        </LineupSidePanel>
        <div v-else class="la-meta py-10 text-center text-sm">点左侧阵容查看详情</div>
      </div>
    </aside>
    <NDrawer v-else v-model:show="drawerOpen" placement="right" :width="drawerWidth" class="lr-drawer">
      <LineupSidePanel v-if="selected" :lineup="selected" :tier="selected.meta.tier" :routes="false">
        <template #top>
          <MetaStatsBlock
            :lineup="selected"
            :loading="detailLoading.has(selected.meta.key)"
            class="mt-3"
          />
        </template>
      </LineupSidePanel>
    </NDrawer>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { isSplitLayout } from '@shared/tft/lineup-filter'
import type { MetaTftLineup } from '@shared/tft/meta-normalize'
import { normalizeCharacterId } from '@shared/tft/team-code'
import { useElementSize } from '@vueuse/core'
import badgeDown from '@renderer-shared/assets/badges/down-sm.webp'
import badgeUp from '@renderer-shared/assets/badges/up-sm.webp'
import { NButton, NDrawer, NPopover, NScrollbar, NSpin } from 'naive-ui'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CopyButton from './CopyButton.vue'
import MetaStatsBlock from './MetaStatsBlock.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import CoreItems from './table/CoreItems.vue'
import CoreTraits from './table/CoreTraits.vue'
import LineupSidePanel from './table/LineupSidePanel.vue'
import TierBadge from './table/TierBadge.vue'
import { useLineupTable } from './table/use-lineup-table'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { lineupHeroFilter, lineupKeyword, lineupQuality } from './use-lineup-filters'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'
import { useTftMeta } from './use-tft-meta'

defineOptions({ name: 'TftMetaLineups' })

const { chessById, load: loadTft } = useTftData()
const { result, metaLineups, dropped, age, loading, error, detailLoading, load, ensureDetail } = useTftMeta()
const { copyQuiet } = useTeamCode()
const { compact } = useDensity()

const rootEl = ref<HTMLElement>()
const { width: rootWidth } = useElementSize(rootEl)
// 1.6.81：和专家推荐一致，内容区 ≥1240 时右侧固定详情栏，更窄时点行从右侧滑出抽屉
const wide = computed(() => isSplitLayout(rootWidth.value, 1240))
const drawerOpen = ref(false)
const drawerWidth = computed(() => Math.min(420, Math.round(rootWidth.value * 0.92)))
const innerEl = ref<HTMLElement>()
const { width: listWidth } = useElementSize(innerEl)


const stale = computed(() => !!result.value && (age.value.stale || !!result.value.fromCache))
const statusTitle = computed(() => {
  const r = result.value
  if (!r) return undefined
  return [
    `${r.sourceLabel} · ${r.tierLabel}`,
    `统计 ${r.statDate || '—'}${r.period ? ` · 版本 ${r.period}` : ''}`,
    `样本 ${r.sample.toLocaleString('zh-CN')} 场`,
    r.trendDate ? `趋势取 ${r.trendDate} 当天` : ''
  ]
    .filter(Boolean)
    .join('\n')
})
const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const trendTip = (l: MetaTftLineup) =>
  `今天的分数比版本平均${(l.meta.trendDelta ?? 0) > 0 ? '高' : '低'} ${Math.abs(l.meta.trendDelta ?? 0).toFixed(2)}（当天样本少，仅作参考）`

const TIER_ORDER = ['S', 'A', 'B', 'C']
const filtered = computed(() => {
  const kw = lineupKeyword.value.trim().toLowerCase()
  const q = lineupQuality.value
  const hero = lineupHeroFilter.value ? normalizeCharacterId(lineupHeroFilter.value) : ''
  return metaLineups.value.filter((l) => {
    if (q !== 'all' && TIER_ORDER.indexOf(l.meta.tier) > TIER_ORDER.indexOf(q)) return false
    if (hero && !l.heroes.some((h) => normalizeCharacterId(h.heroId) === hero)) return false
    if (!kw) return true
    if (l.name.toLowerCase().includes(kw)) return true
    return l.heroes.some((h) => (chessById.value.get(h.heroId)?.name ?? '').includes(kw))
  })
})

const selectedId = ref<string | null>(null)
const selected = computed(
  () => filtered.value.find((l) => l.id === selectedId.value) ?? filtered.value[0] ?? null
)
watch(
  selected,
  (l) => {
    if (l && wide.value) ensureDetail(l)
  },
  { immediate: true }
)
const openDetail = (l: MetaTftLineup) => {
  selectedId.value = l.id
  ensureDetail(l)
  if (!wide.value) drawerOpen.value = true
}
// 1.6.109：从指挥台（云顶模式）点一套阵容进来：?lineup=<id> 直接打开这一套，打开后把参数去掉
const route = useRoute()
const router = useRouter()
watch(
  () => [route.query.lineup, metaLineups.value.length] as const,
  ([id]) => {
    if (typeof id !== 'string' || !id || !metaLineups.value.length) return
    const l = metaLineups.value.find((x) => x.id === id)
    const { lineup: _l, ...rest } = route.query
    void router.replace({ query: rest })
    if (!l) return
    // 筛选条件把它藏起来了就先清掉
    if (!filtered.value.some((x) => x.id === id)) {
      lineupKeyword.value = ''
      lineupHeroFilter.value = null
      lineupQuality.value = 'all'
    }
    openDetail(l)
  },
  { immediate: true }
)
/** 核心装备：主 C 的装备（没有就用毕业装） */
const carryItems = (l: MetaTftLineup) =>
  l.heroes.find((h) => h.heroId === l.meta.carryHeroId)?.equipment.length
    ? l.heroes.find((h) => h.heroId === l.meta.carryHeroId)!.equipment
    : l.meta.bis
const { avatarSize, showTraits, showItems, gridStyle } = useLineupTable({
  width: listWidth,
  rows: computed(() => filtered.value.map((l) => l.heroes.map((h) => h.heroId === l.meta.carryHeroId))),
  extra: [46, 54, 54],
  scale: computed(() => (compact.value ? 0.85 : 1))
})

onMounted(() => {
  void loadTft()
  if (!result.value) void load()
})
</script>

<style scoped src="./table/lineup-table.css"></style>
<style scoped>
.ml {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.ml__list {
  flex: 1;
  min-width: 0;
  height: 100%;
}
.ml__inner {
  padding-top: 4px;
  padding-bottom: 24px;
}
.ml .ml__inner {
  max-width: none;
}
.ml.is-split .ml__inner {
  padding-right: 12px;
}
.ml__side {
  width: 368px;
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  padding: 4px var(--la-page-pad) 16px 0;
  box-sizing: border-box;
}
.ml__side-box {
  flex: 1;
  min-width: 0;
  min-height: 0;
  border-radius: 4px;
  border: 1px solid rgba(200, 170, 110, 0.32);
  background:
    var(--hx-dots),
    linear-gradient(180deg, #0e1524, #0a0f1a);
  overflow: hidden;
}
/* 状态条：单行，放不下时省略中间几段（完整内容在悬停） */
.ml-status {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
  white-space: nowrap;
  background: linear-gradient(90deg, rgba(200, 170, 110, 0.05), rgba(255, 255, 255, 0.02));
  border: 1px solid var(--la-hairline);
}
.ml-status > span:not(.flex-1) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ml-status > .ml-warn,
.ml-status > button {
  flex-shrink: 0;
}
.ml-status.is-stale {
  border-color: rgba(232, 182, 74, 0.45);
  background: rgba(232, 182, 74, 0.06);
}
.ml-warn {
  color: var(--la-warn);
}
.ml-err,
.ml-note {
  margin-bottom: 8px;
  font-size: var(--la-fs-xs);
  line-height: 1.6;
  color: var(--la-warn);
}
.ml-note {
  color: var(--la-text-2);
}
.ml-tier {
  position: relative;
}
.ml-rank {
  position: absolute;
  left: -8px;
  top: -4px;
  font-size: 10px;
  color: var(--la-text-3);
  font-variant-numeric: tabular-nums;
}
.ml-trend {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.ml-games {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
.ml-guide {
  flex-shrink: 0;
  color: var(--la-gold-1);
}
.ml-num {
  text-align: right;
  white-space: nowrap;
}
.ml-num--v {
  font-size: 13px;
  font-weight: 600;
  color: #e9e1cc;
  font-variant-numeric: tabular-nums;
}
</style>
<style src="./table/lineup-drawer.css"></style>
