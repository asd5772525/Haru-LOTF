<template>
  <!--
    全部阵容（1.6.36）：单行阵容（约 76px）。内容区宽 ≥ 1180 时右侧固定详情栏 + 底部追三 / 利息计算器，
    列表和详情栏各自滚动；窄时点行内展开（不再自动展开第一套）。
  -->
  <div ref="rootEl" class="lr" :class="{ 'is-split': wide }">
    <NScrollbar class="lr__list">
      <div class="la-page lr__inner">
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
        <NEmpty
          v-else-if="!filtered.length && !(lineupOnlyFavorites && droppedFavorites.length)"
          :description="
            lineupOnlyFavorites ? '还没有收藏的阵容，点阵容名前的 ☆ 收藏' : '没有匹配的阵容'
          "
          class="py-10"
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

        <div class="la-row-list">
          <div
            v-for="({ best: l, others }, index) in grouped"
            :key="l.id"
            :ref="(el) => setRowRef(l.id, el)"
            class="lineup-row la-row"
            :class="[
              qualityBarClass(l.quality),
              {
                'is-selected':
                  wide && (selected?.id === l.id || others.some((o) => o.id === selected?.id)),
                'is-open': !wide && expanded.has(l.id)
              }
            ]"
            @click="onRowClick(l)"
          >
            <div class="lr-row">
              <span class="lr-row__rank">{{ index + 1 }}</span>
              <button
                type="button"
                class="fav-btn"
                :class="{ 'is-on': isGroupFavorite(l, others) }"
                v-tip="isGroupFavorite(l, others) ? '取消收藏' : '收藏这个阵容'"
                @click.stop="toggleGroupFavorite(l, others)"
              >
                {{ isGroupFavorite(l, others) ? '★' : '☆' }}
              </button>
              <span class="q-chip" :class="qualityBarClass(l.quality)">{{ l.quality || '-' }}</span>
              <div class="lr-row__name">
                <div class="flex min-w-0 items-center gap-1.5">
                  <span class="lineup-name min-w-0 truncate" :title="l.name">{{ l.name }}</span>
                  <span v-if="isNewLineup(l)" class="new-badge">新上榜</span>
                  <TempoBadge :lineup="l" />
                </div>
                <div class="lr-row__sub">
                  <span v-if="l.needLevel" class="shrink-0">{{ l.needLevel }} 级成型</span>
                  <LineupSourceLine
                    class="min-w-0"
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
              <div class="lr-row__heroes">
                <div
                  v-for="h in l.heroes"
                  :key="h.heroId + h.location"
                  class="flex flex-col items-center"
                >
                  <TftChampionAvatar
                    :champion="chessById.get(h.heroId)"
                    :fallback="h.heroId"
                    :size="avatar(36)"
                    :star="l.coreHeroIds.includes(h.heroId) ? 3 : undefined"
                    :star-row="rowHasStars(l)"
                    :carry="carryOf(l).has(h.heroId)"
                  />
                  <div class="mt-px flex h-[12px] gap-px">
                    <img
                      v-for="(e, i) in h.equipment"
                      :key="i"
                      :src="equipByKey.get(e)?.image"
                      :title="equipByKey.get(e)?.name ?? e"
                      class="h-[12px] w-[12px] rounded-sm"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
              <div class="lr-row__actions" @click.stop>
                <CopyButton
                  label="复制码"
                  :action="() => copyQuiet(l.heroes.map((h) => h.heroId))"
                />
                <OverlayButton :lineup="l" short />
                <NButton v-if="!wide" size="tiny" secondary @click="toggle(l.id)">
                  {{ expanded.has(l.id) ? '收起' : '详情' }}
                </NButton>
              </div>
            </div>
            <SameCodeChip
              v-if="others.length"
              class="lr-row__indent"
              part="list"
              :items="sameCodeItems(others)"
              :open="openSame.has(l.id)"
              :selectable="wide"
              @select="(id) => selectOther(id)"
            />
            <Transition name="la-expand">
              <LineupDetail
                v-if="!wide && expanded.has(l.id)"
                :lineup="l"
                class="lr-row__indent mt-3"
                routes-clickable
                @click.stop
                @select="(x) => jumpTo(x)"
              />
            </Transition>
          </div>
        </div>
      </div>
    </NScrollbar>

    <!-- 宽：右侧详情栏（独立滚动）+ 底部追三 / 利息 -->
    <aside v-if="wide" class="lr__side">
      <NScrollbar class="lr__side-scroll">
        <div class="side-panel">
          <template v-if="selected">
            <div class="flex items-center gap-2">
              <span class="q-chip" :class="qualityBarClass(selected.quality)">{{
                selected.quality || '-'
              }}</span>
              <span class="lineup-name lineup-name--lg min-w-0 flex-1 truncate" :title="selected.name">{{
                selected.name
              }}</span>
            </div>
            <div class="la-meta mt-1 flex items-center gap-2 text-xs">
              <span v-if="selected.needLevel">{{ selected.needLevel }} 级成型</span>
              <LineupSourceLine
                :author="selected.author"
                :at="selected.updatedAt"
                :video-url="selected.videoUrl"
              />
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <CopyButton
                primary
                size="small"
                :action="() => copyQuiet(selected!.heroes.map((h) => h.heroId))"
              />
              <OverlayButton :lineup="selected" size="small" />
            </div>

            <div class="side-title">羁绊</div>
            <div class="flex flex-wrap gap-1">
              <span
                v-for="t in selectedTraits"
                :key="t.id"
                class="trait-chip"
                :class="{ 'is-on': t.active > 0 }"
                :title="t.next ? `下一档需要 ${t.next} 个` : '已满档'"
              >
                <img v-if="t.image" :src="t.image" loading="lazy" />
                {{ t.count }} {{ t.name }}
              </span>
            </div>

            <div class="side-title">装备</div>
            <div class="flex flex-col gap-1">
              <div
                v-for="h in selected.heroes.filter((x) => x.equipment.length)"
                :key="h.heroId + h.location"
                class="flex items-center gap-2"
              >
                <TftChampionAvatar
                  :champion="chessById.get(h.heroId)"
                  :fallback="h.heroId"
                  :size="28"
                  :carry="carryOf(selected).has(h.heroId)"
                />
                <span class="w-16 truncate text-xs">{{
                  chessById.get(h.heroId)?.name ?? h.heroId
                }}</span>
                <div class="flex min-w-0 flex-wrap gap-1">
                  <span v-for="(e, i) in h.equipment" :key="i" class="equip-chip">
                    <img :src="equipByKey.get(e)?.image" loading="lazy" />
                    {{ equipByKey.get(e)?.name ?? e }}
                  </span>
                </div>
              </div>
            </div>

            <TempoCard :lineup="selected" show-text class="mt-4" />
            <TransitionRoutes
              :lineup="selected"
              class="mt-4"
              clickable
              :limit="8"
              @select="(x) => jumpTo(x)"
            />

            <div class="side-title">阵容图</div>
            <LineupDetail :lineup="selected" hide-tempo hide-routes />
          </template>
          <div v-else class="la-meta py-10 text-center text-sm">点左侧阵容查看详情</div>
        </div>
      </NScrollbar>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { isSplitLayout, matchesLineupFilter } from '@shared/tft/lineup-filter'
import { NAlert, NButton, NEmpty, NScrollbar, NSpin } from 'naive-ui'
import { carryHeroIds, lineupTraits } from '@shared/tft/lineup-insights'
import { type TftLineup, heroItemStats, qualityRank } from '@shared/tft/tencent-data'
import { useElementSize } from '@vueuse/core'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import SameCodeChip, { type SameCodeItem } from './SameCodeChip.vue'
import { collapseSameCode } from './use-lineup-collapse'
import { groupLineupsByCode } from '@shared/tft/lineup-group'
import LineupSourceLine from './LineupSourceLine.vue'
import { useLineupFreshness } from './use-lineup-freshness'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TempoCard from './TempoCard.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import TransitionRoutes from './TransitionRoutes.vue'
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

const { lineups, chessById, equipByKey, traits, isLoading, error, load } = useTftData()
const { copyTeamCode, copyQuiet } = useTeamCode()
const { avatar } = useDensity()

// 两栏按本页内容区宽度（≥ 1360，列表要放得下单行阵容）判断，不看窗口宽度：右侧固定详情栏，点行切换；窄时行内展开
const rootEl = ref<HTMLElement>()
const { width: rootWidth } = useElementSize(rootEl)
const wide = computed(() => isSplitLayout(rootWidth.value))
const selectedId = ref<string | null>(null)
const selected = computed(
  () =>
    filtered.value.find((l) => l.id === selectedId.value) ??
    lineups.value.find((l) => l.id === selectedId.value) ??
    filtered.value[0] ??
    null
)
const onRowClick = (l: TftLineup) => {
  if (wide.value) selectedId.value = l.id
  else toggle(l.id)
}
const rowRefs = new Map<string, Element>()
const setRowRef = (id: string, el: unknown) => {
  if (el instanceof Element) rowRefs.set(id, el)
  else rowRefs.delete(id)
}
/** 转型路线点击：选中并滚到那一行（窄屏展开它的详情） */
const jumpTo = (l: TftLineup) => {
  selectedId.value = l.id
  if (!wide.value) expanded.add(l.id)
  rowRefs.get(l.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const carryCache = new WeakMap<TftLineup, Set<string>>()
const carryOf = (l: TftLineup) => {
  let c = carryCache.get(l)
  if (!c) carryCache.set(l, (c = carryHeroIds(l)))
  return c
}
const selectedTraits = computed(() =>
  selected.value ? lineupTraits(selected.value, chessById.value, traits.value) : []
)
/** 这一行有人带星（核心三星）时星级行留位让头像对齐；没人有星就收起 */
const rowHasStars = (l: TftLineup) => l.heroes.some((h) => l.coreHeroIds.includes(h.heroId))
const qualityBarClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q === 'S' ? 'q-s' : q === 'A' ? 'q-a' : 'q-other'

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

const expanded = reactive(new Set<string>())
const toggle = (id: string) => (expanded.has(id) ? expanded.delete(id) : expanded.add(id))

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
  if (!wide.value) {
    const g = grouped.value.find((x) => x.others.some((o) => o.id === id))
    if (g) expanded.add(g.best.id)
  }
}

const { isNewLineup } = useLineupSeen()

onMounted(() => load())
// 1.6.36：窄时不再自动展开第一套（以前 1100 宽下首套展开有 1374px 高，后面的阵容全被推出屏幕）
</script>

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
/* 右侧详情栏：和列表各自滚动，高度 = 剩余视口，底部常驻追三 / 利息 */
.lr__side {
  width: 440px;
  max-width: 40%;
  min-width: 360px;
  flex-shrink: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 4px var(--la-page-pad) 16px 0;
  box-sizing: border-box;
}
.lr__side-scroll {
  flex: 1;
  min-height: 0;
  border-radius: 10px;
  border: 1px solid rgba(212, 175, 55, 0.25);
  background: rgba(16, 16, 19, 0.92);
}
.hero-stats {
  background: rgba(255, 255, 255, 0.05);
}
.dropped {
  border: 1px dashed rgba(255, 255, 255, 0.15);
}
/* 单行阵容：序号 / 收藏 / 评级 / 名字列（名字 + 节奏 + 来源小字）/ 头像带装备 / 复制 · 小窗 */
.lineup-row.la-row {
  padding-top: max(6px, calc(var(--la-row-pad-y) - 4px));
  padding-bottom: max(6px, calc(var(--la-row-pad-y) - 4px));
}
.lr-row {
  display: grid;
  grid-template-columns: 20px 28px auto minmax(180px, 320px) minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 8px;
}
.lr-row__rank {
  text-align: right;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
}
.lr-row__name {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.lr-row__sub {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
}
.lr-row__same {
  align-self: flex-start;
}
.lr-row__heroes {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
}
.lr-row__actions {
  flex-shrink: 0;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 6px;
}
.lr-row__indent {
  margin-left: 92px;
}
/* 收藏星：视觉小，热区 28×28；未收藏用 t2 颜色，不用透明度 */
.fav-btn {
  appearance: none;
  display: grid;
  place-items: center;
  width: var(--la-hit);
  height: var(--la-hit);
  border: 0;
  border-radius: 6px;
  background: transparent;
  padding: 0;
  font-size: 16px;
  line-height: 1;
  color: var(--la-text-2);
  cursor: pointer;
}
.fav-btn:hover {
  color: var(--la-gold-1);
  background: rgba(255, 255, 255, 0.05);
}
.fav-btn.is-on {
  color: #eab308;
}
/* D1：按评级的左侧色条（SS 金 / S 紫 / A 蓝 / 其他灰），名字更醒目，次要信息更小更淡 */
.lineup-row {
  position: relative;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-left: 4px solid var(--q-color, #6b6b70);
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.lineup-row:hover {
  background: rgba(255, 255, 255, 0.045);
}
.lineup-row.is-selected {
  background: rgba(212, 175, 55, 0.08);
  border-top-color: rgba(212, 175, 55, 0.35);
  border-right-color: rgba(212, 175, 55, 0.35);
  border-bottom-color: rgba(212, 175, 55, 0.35);
}
.q-ss {
  --q-color: #e8c25a;
}
.q-s {
  --q-color: #a970e8;
}
.q-a {
  --q-color: #4f97e8;
}
.q-other {
  --q-color: #6b6b70;
}
.q-chip {
  flex-shrink: 0;
  min-width: 28px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: var(--la-fs-xs);
  font-weight: 700;
  text-align: center;
  color: #1a1405;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.lineup-name {
  font-size: var(--la-fs-title);
  font-weight: 700;
  color: #f4ecd6;
}
.lineup-name--lg {
  font-size: var(--la-fs-lg);
}
.side-panel {
  padding: 14px;
}
.side-title {
  margin: 14px 0 6px;
  font-size: var(--la-fs-xs);
  font-weight: 600;
  color: var(--la-gold-1);
}
.trait-chip,
.equip-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px 1px 2px;
  border-radius: 999px;
  font-size: var(--la-fs-xs);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.trait-chip img,
.equip-chip img {
  width: 16px;
  height: 16px;
  border-radius: 3px;
}
.trait-chip.is-on {
  color: #f3d98b;
  border-color: rgba(212, 175, 55, 0.5);
}
.trait-chip:not(.is-on) {
  color: var(--la-text-2);
}
.new-badge {
  /* 1.6.49：窄时不再竖排成三行 */
  flex-shrink: 0;
  white-space: nowrap;
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: var(--la-fs-xs);
  font-weight: 500;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
  vertical-align: middle;
}
/* 评级角标：S 档金色渐变，A 及以下浅铜色 */
.q-a .q-chip,
.q-chip.q-a,
.q-other .q-chip,
.q-chip.q-other {
  background: linear-gradient(180deg, #ddd3b8, #9a8f72);
}
</style>
