<template>
  <!--
    1.6.42 高分段推荐：掌盟「胜率阵容」大师以上（样本不足退钻石以上）按版本统计，贝叶斯收缩打分分 S/A/B/C；
    当天数据算上升 / 下降。宽屏右侧详情（等级分布、主C 毕业装、站位、过渡），窄屏行内展开。
  -->
  <div ref="rootEl" class="ml" :class="{ 'is-split': wide }">
    <NScrollbar class="ml__list">
      <div class="la-page ml__inner">
        <div class="ml-status" :class="{ 'is-stale': stale }">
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
        <NEmpty v-else-if="!filtered.length && result" description="没有匹配的阵容" class="py-10" />

        <div class="la-row-list">
          <div
            v-for="l in filtered"
            :key="l.id"
            class="lineup-row la-row"
            :class="[`t-${l.meta.tier}`, { 'is-selected': wide && selected?.id === l.id, 'is-open': !wide && expanded.has(l.id) }]"
            @click="onRowClick(l)"
          >
            <div class="ml-row">
              <span class="ml-row__rank">{{ l.meta.rank }}</span>
              <span class="tier-chip" :class="`t-${l.meta.tier}`">{{ l.meta.tier }}</span>
              <div class="ml-row__name">
                <div class="flex min-w-0 items-center gap-1.5">
                  <span class="lineup-name min-w-0 truncate" :title="l.name">{{ l.name }}</span>
                  <span v-if="l.meta.trend === 'up'" class="trend is-up" v-tip="trendTip(l)">▲ 上升</span>
                  <span v-else-if="l.meta.trend === 'down'" class="trend is-down" v-tip="trendTip(l)">▼ 下降</span>
                  <TempoBadge :lineup="l" />
                </div>
                <div class="ml-row__stats">
                  <span>均名 <b>{{ l.meta.stats.avgRank.toFixed(2) }}</b></span>
                  <span>前四 <b>{{ pct(l.meta.stats.top4) }}</b></span>
                  <span>吃鸡 <b>{{ pct(l.meta.stats.top1) }}</b></span>
                  <span>{{ l.meta.stats.games.toLocaleString('zh-CN') }} 场</span>
                  <span v-if="l.meta.guide" class="guide-tag" v-tip="`提示借用攻略：${l.meta.guide.name}`">有攻略</span>
                </div>
              </div>
              <div class="ml-row__heroes">
                <div v-for="h in l.heroes" :key="h.heroId" class="flex flex-col items-center">
                  <TftChampionAvatar
                    :champion="chessById.get(h.heroId)"
                    :fallback="h.heroId"
                    :size="avatar(36)"
                    :star="h.star >= 3 ? 3 : undefined"
                    :star-row="l.heroes.some((x) => x.star >= 3)"
                    :carry="h.heroId === l.meta.carryHeroId"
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
              <div class="ml-row__actions" @click.stop>
                <CopyButton label="复制码" :action="() => copyQuiet(l.heroes.map((h) => h.heroId))" />
                <OverlayButton :lineup="l" short />
                <NButton v-if="!wide" size="tiny" quaternary @click="toggle(l)">
                  {{ expanded.has(l.id) ? '收起' : '详情' }}
                </NButton>
              </div>
            </div>
            <Transition name="la-expand">
              <div v-if="!wide && expanded.has(l.id)" class="ml-row__indent mt-3" @click.stop>
                <MetaStatsBlock :lineup="l" :loading="detailLoading.has(l.meta.key)" />
                <LineupDetail :lineup="l" hide-routes class="mt-3" />
              </div>
            </Transition>
          </div>
        </div>
        <div v-if="dropped > 0" class="la-meta mt-2 text-xs">
          另有 {{ dropped }} 套含棋子表里找不到的棋子（新版本数据还没同步），已隐藏。
        </div>
      </div>
    </NScrollbar>

    <aside v-if="wide" class="ml__side">
      <NScrollbar class="ml__side-scroll">
        <div class="side-panel">
          <template v-if="selected">
            <div class="flex items-center gap-2">
              <span class="tier-chip" :class="`t-${selected.meta.tier}`">{{ selected.meta.tier }}</span>
              <span class="lineup-name lineup-name--lg min-w-0 flex-1 truncate" :title="selected.name">{{
                selected.name
              }}</span>
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <CopyButton primary size="small" :action="() => copyQuiet(selected!.heroes.map((h) => h.heroId))" />
              <OverlayButton :lineup="selected" size="small" />
            </div>
            <MetaStatsBlock :lineup="selected" :loading="detailLoading.has(selected.meta.key)" class="mt-3" />
            <div class="side-title">站位与过渡</div>
            <LineupDetail :lineup="selected" hide-routes />
          </template>
          <div v-else class="la-meta py-10 text-center text-sm">点左侧阵容查看详情</div>
        </div>
      </NScrollbar>
      <MiniCalc class="ml__calc" />
    </aside>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { isSplitLayout } from '@shared/tft/lineup-filter'
import type { MetaTftLineup } from '@shared/tft/meta-normalize'
import { normalizeCharacterId } from '@shared/tft/team-code'
import { useElementSize } from '@vueuse/core'
import { NButton, NEmpty, NScrollbar, NSpin } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import LineupDetail from './LineupDetail.vue'
import MetaStatsBlock from './MetaStatsBlock.vue'
import MiniCalc from './MiniCalc.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { lineupHeroFilter, lineupKeyword, lineupQuality } from './use-lineup-filters'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'
import { useTftMeta } from './use-tft-meta'

defineOptions({ name: 'TftMetaLineups' })

const { chessById, equipByKey, load: loadTft } = useTftData()
const { result, metaLineups, dropped, age, loading, error, detailLoading, load, ensureDetail } = useTftMeta()
const { copyQuiet } = useTeamCode()
const { avatar } = useDensity()

const rootEl = ref<HTMLElement>()
const { width: rootWidth } = useElementSize(rootEl)
const wide = computed(() => isSplitLayout(rootWidth.value))

const stale = computed(() => !!result.value && (age.value.stale || !!result.value.fromCache))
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
const expanded = reactive(new Set<string>())
const toggle = (l: MetaTftLineup) => {
  if (expanded.has(l.id)) expanded.delete(l.id)
  else {
    expanded.add(l.id)
    ensureDetail(l)
  }
}
const onRowClick = (l: MetaTftLineup) => {
  if (wide.value) {
    selectedId.value = l.id
    ensureDetail(l)
  } else toggle(l)
}

onMounted(() => {
  void loadTft()
  if (!result.value) void load()
})
</script>

<style scoped>
.ml {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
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
  width: 440px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 4px var(--la-page-pad) 16px 0;
  box-sizing: border-box;
}
.ml__side-scroll {
  flex: 1;
  min-height: 0;
  border-radius: 10px;
  border: 1px solid rgba(212, 175, 55, 0.25);
  background: rgba(16, 16, 19, 0.92);
}
.ml__calc {
  flex-shrink: 0;
}
.ml-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-bottom: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--la-hairline);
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
.lineup-row.la-row {
  padding-top: max(6px, calc(var(--la-row-pad-y) - 4px));
  padding-bottom: max(6px, calc(var(--la-row-pad-y) - 4px));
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
.ml-row {
  display: grid;
  grid-template-columns: 20px auto minmax(200px, 330px) minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 8px;
}
.ml-row__rank {
  text-align: right;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
}
.ml-row__name {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ml-row__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-3);
  font-variant-numeric: tabular-nums;
}
.ml-row__stats b {
  color: var(--la-text-1);
  font-weight: 600;
}
.ml-row__heroes {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
}
.ml-row__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ml-row__indent {
  margin-left: 40px;
}
.tier-chip {
  flex-shrink: 0;
  min-width: 24px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: var(--la-fs-xs);
  font-weight: 800;
  text-align: center;
  color: #1a1405;
  background: linear-gradient(180deg, #ddd3b8, #9a8f72);
}
.tier-chip.t-S {
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.tier-chip.t-A {
  background: linear-gradient(180deg, #c9a8f3, #8a5cd0);
}
.tier-chip.t-B {
  background: linear-gradient(180deg, #9cc6f5, #4f86c8);
}
.trend {
  flex-shrink: 0;
  font-size: var(--la-fs-xs);
  font-weight: 600;
  white-space: nowrap;
}
.trend.is-up {
  color: var(--la-ok);
}
.trend.is-down {
  color: var(--la-bad);
}
.guide-tag {
  color: var(--la-gold-1);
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
</style>
