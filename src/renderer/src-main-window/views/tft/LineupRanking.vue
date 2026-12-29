<template>
  <!--
    全部阵容（1.6.36）：单行阵容（约 76px）。内容区宽 ≥ 1180 时右侧固定详情栏 + 底部追三 / 利息计算器，
    列表和详情栏各自滚动；窄时点行内展开（不再自动展开第一套）。
  -->
  <div ref="rootEl" class="lr" :class="{ 'is-split': wide }">
    <NScrollbar class="lr__list">
      <div ref="innerEl" class="la-page lr__inner">
        <NAlert v-if="error && !lineups.length" type="warning" class="mb-3" :show-icon="false">
          阵容数据获取失败，也没有本地缓存：{{ error }}。可点右上角「获取最新」重试。
        </NAlert>

        <div
          v-if="lineupHeroFilter && heroStats"
          class="hero-stats mb-3 flex flex-wrap items-center gap-2 rounded-md p-2 text-xs"
        >
          <TftChampionAvatar :champion="chessById.get(lineupHeroFilter)" :size="32" />
          <span>
            {{ chessById.get(lineupHeroFilter)?.name }} 出现在
            {{ filtered.length }} 个推荐阵容里<template v-if="heroStats.carried"
              >，{{ heroStats.carried }} 个让它带装备。常见装备：</template
            ><template v-else>，没有阵容让它带装备。</template>
          </span>
          <div
            v-for="item in heroStats.items.slice(0, 6)"
            :key="item.key"
            class="flex items-center gap-1"
          >
            <img :src="equipByKey.get(item.key)?.image" class="h-5 w-5 rounded-sm" />
            <span>{{ equipByKey.get(item.key)?.name ?? item.key }} ×{{ item.count }}</span>
          </div>
        </div>

        <div v-if="isLoading && !lineups.length" class="py-10 text-center"><NSpin /></div>
        <EmptyState
          v-else-if="!filtered.length && !(lineupOnlyFavorites && droppedFavorites.length)"
          kind="nodata"
          :title="lineupOnlyFavorites ? '还没有收藏的阵容' : '没有匹配的阵容'"
          :desc="lineupOnlyFavorites ? '点阵容名前的 ☆ 收藏' : undefined"
        />

        <div
          v-if="lineupOnlyFavorites && droppedFavorites.length"
          class="dropped mb-3 rounded-md p-3"
        >
          <div class="la-meta mb-2 text-xs">
            以下收藏已不在当前排行（可能是版本更新下榜），仍可复制阵容码
          </div>
          <div v-for="f in droppedFavorites" :key="f.name" class="flex items-center gap-2 py-1">
            <span class="flex-1 truncate text-sm" :title="f.name">{{ f.name }}</span>
            <div class="flex gap-1">
              <TftChampionAvatar
                v-for="id in f.heroIds"
                :key="id"
                :champion="chessById.get(id)"
                :fallback="id"
                :size="24"
              />
            </div>
            <NButton size="tiny" secondary @click="copyTeamCode(f.heroIds)">复制阵容码</NButton>
            <NButton size="tiny" quaternary @click="removeSnapshot(f.name)">移除</NButton>
          </div>
        </div>

        <!-- 1.6.81 B7 表格：强度评级 / 阵容名 / 棋子头像 / 核心羁绊 / 核心装备 / 操作 -->
        <div v-if="grouped.length" class="lt-head lt-grid" :style="gridStyle">
          <span>强度评级</span><span>阵容名</span><span>棋子头像</span>
          <span v-if="showTraits">核心羁绊</span><span v-if="showItems">核心装备</span>
          <span class="lt-c-act">操作</span>
        </div>
        <div class="lt-list">
          <div
            v-for="{ best: l, others } in grouped"
            :key="l.id"
            :ref="(el) => setRowRef(l.id, el)"
            class="lt-row"
            :class="{
              'is-selected': selected?.id === l.id || others.some((o) => o.id === selected?.id)
            }"
            @click="onRowClick(l)"
          >
            <div class="lt-grid" :style="gridStyle">
              <div class="lt-c-tier"><TierBadge :tier="l.quality" :size="38" /></div>
              <div class="lt-c-name">
                <div class="lt-name">
                  <span class="lt-name__t" :title="l.name">{{ l.name }}</span>
                  <span v-if="isNewLineup(l)" class="new-badge">新上榜</span>
                </div>
                <div class="lt-tags">
                  <span v-if="l.needLevel" class="lt-tag">{{ l.needLevel }} 级成型</span>
                  <TempoBadge :lineup="l" />
                  <LineupSourceLine
                    class="lt-src"
                    :author="l.author"
                    :at="l.updatedAt"
                    :video-url="l.videoUrl"
                    clickable-author
                    @author="(a) => (lineupAuthorFilter = a)"
                  />
                </div>
                <SameCodeChip
                  v-if="others.length"
                  part="chip"
                  class="lr-row__same"
                  :items="sameCodeItems(others)"
                  :open="openSame.has(l.id)"
                  @update:open="(v) => toggleSame(l.id, v)"
                />
              </div>
              <div class="lt-c-heroes">
                <TftChampionAvatar
                  v-for="h in l.heroes"
                  :key="h.heroId + h.location"
                  class="lt-av"
                  :champion="chessById.get(h.heroId)"
                  :fallback="h.heroId"
                  :size="avatarSize"
                  :star="l.coreHeroIds.includes(h.heroId) ? 3 : undefined"
                  :star-row="false"
                  :carry="carryOf(l).has(h.heroId)"
                />
              </div>
              <CoreTraits v-if="showTraits" :lineup="l" :max="4" />
              <CoreItems v-if="showItems" :items="coreItems(l)" />
              <div class="lt-c-act" @click.stop>
                <button
                  type="button"
                  class="lt-ib"
                  :class="{ 'is-fav': isGroupFavorite(l, others) }"
                  v-tip="isGroupFavorite(l, others) ? '取消收藏' : '收藏这个阵容'"
                  :aria-label="isGroupFavorite(l, others) ? '取消收藏' : '收藏'"
                  @click="toggleGroupFavorite(l, others)"
                >
                  {{ isGroupFavorite(l, others) ? '★' : '☆' }}
                </button>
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
            <SameCodeChip
              v-if="others.length"
              class="lr-row__indent"
              part="list"
              :items="sameCodeItems(others)"
              :open="openSame.has(l.id)"
              selectable
              @select="(id) => selectOther(id)"
            />
          </div>
        </div>
      </div>
    </NScrollbar>

    <!-- 宽（≥1240）：右侧详情栏；窄：从右侧滑出的抽屉 -->
    <aside v-if="wide" class="lr__side">
      <div class="lr__side-box">
        <LineupSidePanel v-if="selected" :lineup="selected" @select="(x) => jumpTo(x)" />
        <div v-else class="la-meta py-10 text-center text-sm">点左侧阵容查看详情</div>
      </div>
    </aside>
    <NDrawer
      v-else
      v-model:show="drawerOpen"
      placement="right"
      :width="drawerWidth"
      class="lr-drawer"
    >
      <LineupSidePanel v-if="selected" :lineup="selected" @select="(x) => jumpTo(x)" />
    </NDrawer>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { isSplitLayout, matchesLineupFilter } from '@shared/tft/lineup-filter'
import { NAlert, NButton, NDrawer, NPopover, NScrollbar, NSpin } from 'naive-ui'
import { carryHeroIds } from '@shared/tft/lineup-insights'
import { type TftLineup, heroItemStats, qualityRank } from '@shared/tft/tencent-data'
import { useElementSize } from '@vueuse/core'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import CoreItems from './table/CoreItems.vue'
import CoreTraits from './table/CoreTraits.vue'
import LineupSidePanel from './table/LineupSidePanel.vue'
import TierBadge from './table/TierBadge.vue'
import { useLineupTable } from './table/use-lineup-table'
import SameCodeChip, { type SameCodeItem } from './SameCodeChip.vue'
import { collapseSameCode } from './use-lineup-collapse'
import { groupLineupsByCode } from '@shared/tft/lineup-group'
import LineupSourceLine from './LineupSourceLine.vue'
import { useLineupFreshness } from './use-lineup-freshness'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { useFavorites } from './use-favorites'
import {
  lineupAuthorFilter,
  lineupHeroFilter,
  lineupKeyword,
  lineupOnlyFavorites,
  lineupQuality
} from './use-lineup-filters'
import { useLineupSeen } from './use-lineup-seen'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const { lineups, chessById, equipByKey, isLoading, error, load } = useTftData()
const { copyTeamCode, copyQuiet } = useTeamCode()

// 两栏按本页内容区宽度（≥ 1360，列表要放得下单行阵容）判断，不看窗口宽度：右侧固定详情栏，点行切换；窄时行内展开
const rootEl = ref<HTMLElement>()
const { width: rootWidth } = useElementSize(rootEl)
// 1.6.81：内容区 ≥1240 时右侧固定详情栏（B7），更窄时点行从右侧滑出抽屉
const wide = computed(() => isSplitLayout(rootWidth.value, 1240))
const drawerOpen = ref(false)
const drawerWidth = computed(() => Math.min(420, Math.round(rootWidth.value * 0.92)))
/** 列表区内容宽度：放不下时依次缩头像、收起核心装备、核心羁绊列，头像不换行 */
const innerEl = ref<HTMLElement>()
const { width: listWidth } = useElementSize(innerEl)
const { compact } = useDensity()
const { avatarSize, showTraits, showItems, gridStyle } = useLineupTable({
  width: listWidth,
  rows: computed(() => grouped.value.map(({ best }) => best.heroes.map((h) => carryOf(best).has(h.heroId)))),
  nameMin: 200,
  scale: computed(() => (compact.value ? 0.85 : 1))
})
const openDetail = (l: TftLineup) => {
  selectedId.value = l.id
  if (!wide.value) drawerOpen.value = true
}
/** 核心装备：带装备最多的主 C 的装备 */
const coreItems = (l: TftLineup) => {
  const carries = carryOf(l)
  let best: string[] = []
  for (const h of l.heroes)
    if (h.equipment.length > best.length && (carries.has(h.heroId) || !best.length)) best = h.equipment
  return best
}
const selectedId = ref<string | null>(null)
const selected = computed(
  () =>
    filtered.value.find((l) => l.id === selectedId.value) ??
    lineups.value.find((l) => l.id === selectedId.value) ??
    filtered.value[0] ??
    null
)
const onRowClick = (l: TftLineup) => openDetail(l)
const rowRefs = new Map<string, Element>()
const setRowRef = (id: string, el: unknown) => {
  if (el instanceof Element) rowRefs.set(id, el)
  else rowRefs.delete(id)
}
/** 转型路线点击：选中并滚到那一行（窄屏展开它的详情） */
const jumpTo = (l: TftLineup) => {
  selectedId.value = l.id
  rowRefs.get(l.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const carryCache = new WeakMap<TftLineup, Set<string>>()
const carryOf = (l: TftLineup) => {
  let c = carryCache.get(l)
  if (!c) carryCache.set(l, (c = carryHeroIds(l)))
  return c
}

const { freshness, hideStaleLineups } = useLineupFreshness()

const heroStats = computed(() =>
  lineupHeroFilter.value ? heroItemStats(lineups.value, lineupHeroFilter.value) : null
)
// 收藏：按阵容 ID 和名称记录，腾讯更新阵容 ID 后仍能按名称认出来
// 同时保存英雄快照，阵容下榜后仍能在「只看收藏」里一键复制阵容码
const {
  snapshots,
  isFavorite,
  toggleFavorite,
  removeSnapshot,
  save: saveFavorites
} = useFavorites()
// 收藏里已经不在当前排行中的阵容（版本更新下榜等）
const droppedFavorites = computed(() => {
  const names = new Set(lineups.value.map((l) => l.name))
  return [...snapshots.values()].filter((s) => !names.has(s.name))
})
// 旧版本收藏没有快照：在线时自动补上
watch(
  lineups,
  (list) => {
    let changed = false
    for (const l of list) {
      if (isFavorite(l) && !snapshots.has(l.name)) {
        snapshots.set(l.name, {
          name: l.name,
          heroIds: l.heroes.map((h) => h.heroId),
          quality: l.quality,
          savedAt: Date.now()
        })
        changed = true
      }
    }
    if (changed) saveFavorites()
  },
  { immediate: true }
)


const filtered = computed(() =>
  lineups.value.filter((l) =>
    matchesLineupFilter(
      l,
      {
        keyword: lineupKeyword.value,
        quality: lineupQuality.value,
        heroId: lineupHeroFilter.value,
        author: lineupAuthorFilter.value,
        onlyFavorites: lineupOnlyFavorites.value,
        hideStale: hideStaleLineups.value
      },
      {
        isFavorite,
        isStale: (x) => freshness(x.updatedAt).stale,
        heroName: (id) => chessById.value.get(id)?.name
      }
    )
  )
)

/**
 * 相同阵容码（腾讯阵容库没有阵容码，按英雄集合判断）的阵容折叠成一张：显示评级最高 / 最新的，
 * 其它的在「另有 N 个相同阵容码」里。只影响显示；收藏跟着显示的那张走（组里任一收藏过就显示已收藏）。
 */
const grouped = computed(() =>
  collapseSameCode.value
    ? groupLineupsByCode(filtered.value, {
        keys: (l) => ({ heroIds: l.heroes.map((h) => h.heroId) }),
        rating: (l) => -qualityRank(l.quality),
        time: (l) => Date.parse(l.updatedAt) || 0
      })
    : filtered.value.map((l) => ({ best: l, others: [] as TftLineup[], key: l.id }))
)
const openSame = reactive(new Set<string>())
const toggleSame = (id: string, v: boolean) => (v ? openSame.add(id) : openSame.delete(id))
const sameCodeItems = (others: TftLineup[]): SameCodeItem[] =>
  others.map((o) => ({
    key: o.id,
    name: o.name,
    quality: o.quality,
    author: o.author,
    at: o.updatedAt
  }))
const isGroupFavorite = (l: TftLineup, others: TftLineup[]) =>
  isFavorite(l) || others.some((o) => isFavorite(o))
const toggleGroupFavorite = (l: TftLineup, others: TftLineup[]) => {
  const favs = [l, ...others].filter((o) => isFavorite(o))
  if (favs.length) favs.forEach((o) => toggleFavorite(o))
  else toggleFavorite(l)
}
/** 在折叠列表里点「看这个」：选中它（宽屏右侧详情）或展开它的详情 */
const selectOther = (id: string) => {
  const target = lineups.value.find((x) => x.id === id)
  if (!target) return
  selectedId.value = id
  if (!wide.value) drawerOpen.value = true
}

const { isNewLineup } = useLineupSeen()

onMounted(() => load())
// 1.6.36：窄时不再自动展开第一套（以前 1100 宽下首套展开有 1374px 高，后面的阵容全被推出屏幕）
</script>

<style scoped src="./table/lineup-table.css"></style>
<style scoped>
.lr {
  display: flex;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  height: 100%;
  min-height: 0;
}
.lr__list {
  flex: 1;
  min-width: 0;
  height: 100%;
}
.lr__inner {
  padding-top: 4px;
  padding-bottom: 24px;
}
.lr .lr__inner {
  max-width: none;
}
.lr.is-split .lr__inner {
  padding-right: 12px;
}
/* 右侧详情栏（≥1240）：和列表各自滚动，1px 金线 + 四角小点 */
.lr__side {
  width: 368px;
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  padding: 4px var(--la-page-pad) 16px 0;
  box-sizing: border-box;
}
.lr__side-box {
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
.hero-stats {
  background: rgba(255, 255, 255, 0.05);
}
.dropped {
  border: 1px dashed rgba(255, 255, 255, 0.15);
}
.lr-row__same {
  align-self: flex-start;
}
.lr-row__indent {
  margin-left: 76px;
  margin-top: 6px;
}
</style>
<style src="./table/lineup-drawer.css"></style>
