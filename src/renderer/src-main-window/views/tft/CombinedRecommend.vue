<template>
  <!--
    按手上的牌（1.6.36 单视图）：左边选棋子和装备（同一面板，「棋子 / 装备」小页签），右边实时推荐阵容。
    选了什么就按什么算：只选棋子 = 按棋子，只选装备 = 按装备，都选 = 综合。我的阵容也参与（只算棋子）。
    内容区宽 ≥ 1000 两栏，窄时上下排。
  -->
  <div ref="rootEl" class="hand" :class="{ 'is-split': split }">
    <!-- 左：选牌 -->
    <section class="hand__pick">
      <NScrollbar class="hand__scroll">
        <div class="hand__pad">
          <div class="mb-2 flex items-center gap-2">
            <span class="hand__title">手上的牌</span>
            <span class="la-meta text-xs">棋子 {{ owned.length }} · 装备 {{ items.length + parts.length }}</span>
            <div class="flex-1" />
            <NButton size="tiny" quaternary :disabled="!hasPick" @click="clearAll">清空</NButton>
          </div>
          <div class="tray">
            <button
              v-for="id in owned"
              :key="'h' + id"
              type="button"
              class="tray__item"
              v-tip="`${chessById.get(id)?.name ?? id}（点一下去掉）`"
              @click="toggleHero(id)"
            >
              <TftChampionAvatar :champion="chessById.get(id)" :fallback="id" :size="32" />
            </button>
            <button
              v-for="id in items"
              :key="'i' + id"
              type="button"
              class="tray__item"
              v-tip="`${equipById.get(id)?.name ?? id}（点一下去掉）`"
              @click="toggleItem(id)"
            >
              <img :src="equipById.get(id)?.image" class="h-8 w-8 rounded" />
            </button>
            <button
              v-for="(id, i) in parts"
              :key="'p' + i"
              type="button"
              class="tray__item"
              v-tip="`${equipById.get(id)?.name ?? id}（散件，点一下去掉）`"
              @click="removePartAt(i)"
            >
              <img :src="equipById.get(id)?.image" class="h-8 w-8 rounded" />
            </button>
            <span v-if="!hasPick" class="la-meta text-xs">在下面点选手上的棋子和装备，右边实时推荐</span>
          </div>
          <div v-if="crafted.length" class="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            <span class="la-meta">散件能合成：</span>
            <span v-for="e in crafted" :key="e.id" class="craft" :title="e.effect">
              <img :src="e.image" class="h-5 w-5 rounded" />{{ e.name }}
            </span>
          </div>

          <div class="mt-3 mb-2 flex items-center gap-2">
            <div class="la-segmented">
              <button
                type="button"
                class="la-segmented__item"
                :class="{ 'is-active': pane === 'heroes' }"
                @click="pane = 'heroes'"
              >
                棋子
              </button>
              <button
                type="button"
                class="la-segmented__item"
                :class="{ 'is-active': pane === 'items' }"
                @click="pane = 'items'"
              >
                装备
              </button>
            </div>
            <div class="flex-1" />
            <NInput
              v-if="pane === 'heroes'"
              v-model:value="heroKw"
              size="small"
              clearable
              placeholder="搜棋子 / 羁绊"
              class="!w-[160px]"
            />
            <NSelect
              v-else
              v-model:value="itemGroup"
              size="small"
              :options="itemGroupOptions"
              class="!w-[130px]"
            />
          </div>

          <template v-if="pane === 'heroes'">
            <div v-for="cost in [1, 2, 3, 4, 5]" :key="cost" class="cost-row">
              <span class="la-meta text-xs">{{ cost }} 费</span>
              <div class="flex flex-wrap gap-1">
                <button
                  v-for="c in byCost(cost)"
                  :key="c.heroId"
                  type="button"
                  class="pick"
                  :class="{ 'is-on': owned.includes(c.heroId) }"
                  v-tip="c.name"
                  @click="toggleHero(c.heroId)"
                >
                  <TftChampionAvatar :champion="c" :size="avatar(36)" />
                </button>
              </div>
            </div>
          </template>
          <div v-else class="flex flex-wrap gap-1.5">
            <template v-if="itemGroup === '1'">
              <button
                v-for="e in groupItems"
                :key="e.id"
                type="button"
                class="pick"
                :class="{ 'is-on': partCount(e.id) > 0 }"
                v-tip="`${e.name}（右键减一）`"
                @click="parts = [...parts, e.id]"
                @contextmenu.prevent="removePart(e.id)"
              >
                <img :src="e.image" class="h-8 w-8 rounded" />
                <span v-if="partCount(e.id) > 1" class="badge">×{{ partCount(e.id) }}</span>
              </button>
            </template>
            <template v-else>
              <button
                v-for="e in groupItems"
                :key="e.id"
                type="button"
                class="pick"
                :class="{ 'is-on': items.includes(e.id) }"
                v-tip="`${e.name}：${e.effect}`"
                @click="toggleItem(e.id)"
              >
                <img :src="e.image" class="h-8 w-8 rounded" loading="lazy" />
              </button>
            </template>
          </div>
          <div class="la-meta mt-3 text-xs">
            打分：每个命中的英雄 1 分（前期/过渡阶段略加权），每件用得上的装备 0.8 分（散件合成的减半）。只按你点选的内容计算，不读取游戏画面，不含胜率。
          </div>
        </div>
      </NScrollbar>
    </section>

    <!-- 右：推荐 -->
    <section class="hand__res">
      <NScrollbar class="hand__scroll">
        <div class="hand__pad">
          <div class="mb-2 flex items-baseline gap-2">
            <span class="hand__title">推荐阵容</span>
            <span class="la-meta text-xs">按契合度排序 · 实时更新<template v-if="hasPick"> · {{ modeText }}</template></span>
          </div>
          <div v-if="!hasPick" class="la-meta py-8 text-center text-sm">
            先点选手上的棋子或装备，两边都选结果更准
          </div>
          <EmptyState v-else-if="!results.length" kind="nodata" title="没有匹配的阵容" size="sm" />

          <TransitionGroup name="la-list" tag="div" class="la-row-list">
            <div
              v-for="r in results.slice(0, 15)"
              :key="r.lineup.id"
              class="result-row la-row"
              :class="r.mine ? 'q-mine' : qualityClass(r.lineup.quality)"
            >
              <div class="flex items-center gap-2">
                <span v-if="r.mine" class="q-chip q-chip--mine">我的</span>
                <span v-else class="q-chip">{{ r.lineup.quality || '-' }}</span>
                <span class="lineup-name min-w-0 flex-1 truncate" :title="r.lineup.name">{{
                  r.lineup.name
                }}</span>
                <TempoBadge v-if="!r.mine" :lineup="r.lineup" />
                <span class="fit" v-tip="`棋子 ${r.championScore} 分 · 装备 ${r.itemScore} 分（合计 ${r.score.toFixed(1)}）`">
                  <span class="fit__bar"><i :style="{ width: `${r.fit}%` }" /></span>
                  <b>{{ r.fit }}%</b>
                </span>
                <template v-if="r.mine">
                  <CopyButton label="复制码" :action="() => copyMine(r.mine!)" />
                  <OverlayButton
                    :title="r.mine.name"
                    :hero-ids="r.mine.heroIds"
                    :images="r.mine.images"
                    :code="r.mine.code"
                    short
                  />
                </template>
                <template v-else>
                  <CopyButton label="复制码" :action="() => copyQuiet(r.lineup.heroes.map((h) => h.heroId))" />
                  <OverlayButton :lineup="r.lineup" short />
                  <NButton size="tiny" secondary @click="toggleExpand(r.lineup.id)">
                    {{ expanded.has(r.lineup.id) ? '收起' : '详情' }}
                  </NButton>
                </template>
              </div>
              <div class="mt-2 flex flex-wrap items-end gap-1.5">
                <div
                  v-for="h in uniqueHeroes(r.lineup)"
                  :key="h.heroId"
                  :class="{ 'is-missing': !isOwned(h.heroId) }"
                  v-tip="isOwned(h.heroId) ? null : `还差：${chessById.get(h.heroId)?.name ?? h.heroId}`"
                >
                  <TftChampionAvatar
                    :champion="chessById.get(h.heroId)"
                    :fallback="h.heroId"
                    :size="avatar(32)"
                    :carry="!r.mine && carryOf(r.lineup).has(h.heroId)"
                  />
                </div>
              </div>
              <div class="la-meta mt-1 text-xs">
                <template v-if="owned.length">
                  已有 {{ r.matchedHeroes.length }} / {{ uniqueHeroes(r.lineup).length }}<template
                    v-if="r.matchedHeroes.length && !r.mine"
                  >（最贴近{{ STAGE_LABEL[r.stage] }}）</template>
                  <template v-if="missingNames(r.lineup).length"> · 还差：{{ missingNames(r.lineup).join('、') }}</template>
                </template>
                <template v-if="items.length || parts.length">
                  <template v-if="owned.length"> · </template>装备命中 {{ r.itemMatches.length }} 件
                </template>
              </div>
              <div v-if="r.itemMatches.length" class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                <div v-for="(m, i) in r.itemMatches" :key="i" class="flex items-center gap-1 text-xs">
                  <img :src="equipById.get(m.equipId)?.image" class="h-5 w-5 rounded" />
                  <template v-if="m.heroId">
                    <span class="la-meta">给</span>
                    <span>{{ chessById.get(m.heroId)?.name ?? m.heroId }}</span>
                    <span v-if="m.kind === 'craft'" class="la-meta">（可合成）</span>
                  </template>
                  <span v-else class="la-meta">阵容里有这个羁绊</span>
                </div>
              </div>
              <Transition name="la-expand">
                <LineupDetail v-if="!r.mine && expanded.has(r.lineup.id)" :lineup="r.lineup" class="mt-3" />
              </Transition>
            </div>
          </TransitionGroup>
        </div>
      </NScrollbar>
    </section>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { handFitPercent, isMineLineupId, mineAsLineup } from '@shared/tft/hand-fit'
import { carryHeroIds, scoreLineupsCombined } from '@shared/tft/lineup-insights'
import { normalizeCharacterId } from '@shared/tft/team-code'
import {
  type TftLineup,
  craftableFromComponents,
  equipGroupType,
  shopChampions
} from '@shared/tft/tencent-data'
import { useElementSize } from '@vueuse/core'
import { NButton, NInput, NScrollbar, NSelect, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { type MyLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'CombinedRecommend' })

const STAGE_LABEL = { early: '前期', mid: '过渡', final: '成型' } as const

const { chess, chessById, lineups, equips, load } = useTftData()
const { copyQuiet, ensureTeamPlanner } = useTeamCode()
const { list: mine, ensureLoaded, markUsed, backfillHeroes } = useMyLineups()
const { avatar } = useDensity()
const message = useMessage()

const rootEl = ref<HTMLElement>()
const { width: rootWidth } = useElementSize(rootEl)
const split = computed(() => rootWidth.value >= 1000)

// 已选内容（sessionStorage，键名与旧版「只按棋子 / 只按装备」相同）
const OWNED_KEY = 'tft-owned-heroes-v1'
const ITEMS_KEY = 'tft-items-pick-v1'
const readJson = <T,>(storage: Storage, key: string, fallback: T): T => {
  try {
    return JSON.parse(storage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
const owned = ref<string[]>(readJson(sessionStorage, OWNED_KEY, []))
const savedItems = readJson<{ mode?: string; items?: string[]; parts?: string[] }>(
  sessionStorage,
  ITEMS_KEY,
  {}
)
const items = ref<string[]>(savedItems.items ?? [])
const parts = ref<string[]>(savedItems.parts ?? [])
watch(owned, (v) => sessionStorage.setItem(OWNED_KEY, JSON.stringify(v)))
watch([items, parts], () => {
  const prev = readJson<Record<string, unknown>>(sessionStorage, ITEMS_KEY, {})
  sessionStorage.setItem(ITEMS_KEY, JSON.stringify({ ...prev, items: items.value, parts: parts.value }))
})
const hasPick = computed(() => !!(owned.value.length || items.value.length || parts.value.length))
const clearAll = () => {
  owned.value = []
  items.value = []
  parts.value = []
}
const modeText = computed(() =>
  owned.value.length && (items.value.length || parts.value.length)
    ? '棋子 + 装备综合'
    : owned.value.length
      ? '按棋子'
      : '按装备'
)

const pane = ref<'heroes' | 'items'>('heroes')
const heroKw = ref('')
const shop = computed(() => shopChampions(chess.value))
const byCost = (cost: number) => {
  const kw = heroKw.value.trim()
  return shop.value.filter(
    (c) =>
      c.cost === cost &&
      (!kw || c.name.includes(kw) || (c.races ?? '').includes(kw) || (c.jobs ?? '').includes(kw))
  )
}
const toggleHero = (id: string) =>
  (owned.value = owned.value.includes(id) ? owned.value.filter((x) => x !== id) : [...owned.value, id])

const itemGroups = computed(() =>
  [
    { type: '2', name: '成装' },
    { type: '1', name: '散件' },
    { type: '5', name: '纹章' },
    { type: '3', name: '光明' },
    { type: '6', name: '神器' }
  ].filter((g) => equips.value.some((e) => equipGroupType(e) === g.type))
)
const itemGroup = ref('2')
const itemGroupOptions = computed(() =>
  itemGroups.value.map((g) => ({
    label: `${g.name}${countInGroup(g.type) ? ` · 已选 ${countInGroup(g.type)}` : ''}`,
    value: g.type
  }))
)
const groupItems = computed(() => equips.value.filter((e) => equipGroupType(e) === itemGroup.value))
const equipById = computed(() => new Map(equips.value.map((e) => [e.id, e])))
const countInGroup = (type: string) =>
  type === '1'
    ? parts.value.length
    : items.value.filter((id) => {
        const e = equipById.value.get(id)
        return !!e && equipGroupType(e) === type
      }).length
const partCount = (id: string) => parts.value.filter((x) => x === id).length
const removePart = (id: string) => {
  const i = parts.value.lastIndexOf(id)
  if (i >= 0) removePartAt(i)
}
const removePartAt = (i: number) => (parts.value = parts.value.filter((_, j) => j !== i))
const toggleItem = (id: string) =>
  (items.value = items.value.includes(id) ? items.value.filter((x) => x !== id) : [...items.value, id])
const crafted = computed(() => craftableFromComponents(equips.value, parts.value))

const mineById = computed(() => new Map(mine.value.map((m) => [`mine:${m.id}`, m])))
const results = computed(() => {
  if (!hasPick.value) return []
  // 我的阵容只有棋子，选了棋子时才参与
  const mineLineups = owned.value.length
    ? mine.value.filter((m) => m.heroIds.length).map(mineAsLineup)
    : []
  const scored = scoreLineupsCombined(
    [...mineLineups, ...lineups.value],
    { owned: owned.value, items: items.value, crafted: crafted.value.map((e) => e.id) },
    equips.value,
    chess.value
  )
  return scored.map((r) => ({
    ...r,
    mine: isMineLineupId(r.lineup.id) ? mineById.value.get(r.lineup.id) : undefined,
    fit: handFitPercent({
      matchedHeroes: r.matchedHeroes.length,
      lineupHeroes: uniqueHeroes(r.lineup).length,
      itemMatches: r.itemMatches.length,
      pickedHeroes: owned.value.length,
      pickedItems: items.value.length + crafted.value.length
    })
  }))
})

const ownedNorm = computed(() => new Set(owned.value.map(normalizeCharacterId)))
const isOwned = (id: string) => ownedNorm.value.has(normalizeCharacterId(id))
const uniqueHeroes = (l: TftLineup) => {
  const seen = new Set<string>()
  return l.heroes.filter((h) => !seen.has(h.heroId) && seen.add(h.heroId))
}
const missingNames = (l: TftLineup) =>
  uniqueHeroes(l)
    .filter((h) => !isOwned(h.heroId))
    .map((h) => chessById.value.get(h.heroId)?.name ?? h.heroId)
const carryOf = (l: TftLineup) => carryHeroIds(l)
const qualityClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q === 'S' ? 'q-s' : q === 'A' ? 'q-a' : 'q-other'

const expanded = reactive(new Set<string>())
const toggleExpand = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))

const copyMine = async (m: MyLineup) => {
  try {
    await navigator.clipboard.writeText(m.code)
  } catch (e: any) {
    message.warning(`复制失败：${e?.message ?? e}`)
    return null
  }
  await markUsed(m)
  return true
}

onMounted(async () => {
  load()
  await ensureLoaded()
  ensureTeamPlanner().then(() => backfillHeroes())
})
</script>

<style scoped>
.hand {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 4px var(--la-page-pad) 16px;
  gap: 12px;
  box-sizing: border-box;
  max-width: calc(var(--la-page-max) + 2 * var(--la-page-pad));
}
.hand.is-split {
  flex-direction: row;
}
.hand__pick,
.hand__res {
  min-height: 0;
  border-radius: var(--la-radius-m);
  border: 1px solid var(--la-gold-border);
  background: rgba(16, 16, 19, 0.6);
}
.hand.is-split .hand__pick {
  flex: 0 0 46%;
  max-width: 600px;
}
.hand.is-split .hand__res {
  flex: 1;
  min-width: 0;
}
.hand:not(.is-split) .hand__pick {
  flex: 0 0 auto;
  max-height: 52%;
}
.hand:not(.is-split) .hand__res {
  flex: 1;
}
.hand__scroll {
  height: 100%;
}
.hand__pad {
  padding: 12px 14px;
}
.hand__title {
  font-size: var(--la-fs-title);
  font-weight: 600;
  color: var(--la-gold-1);
}
.tray {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-height: 48px;
  padding: 6px;
  border-radius: 8px;
  border: 1px dashed rgba(200, 170, 110, 0.3);
}
.tray__item {
  appearance: none;
  border: 0;
  padding: 2px;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}
.tray__item:hover {
  background: rgba(232, 90, 90, 0.15);
}
/* 选牌网格：换行后和「N 费」后面的列对齐 */
.cost-row {
  display: grid;
  grid-template-columns: 40px 1fr;
  align-items: start;
  gap: 4px;
  margin-bottom: 6px;
}
.cost-row > .la-meta {
  padding-top: 10px;
}
.pick {
  position: relative;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  filter: grayscale(0.5) brightness(0.7);
  cursor: pointer;
  transition:
    filter 0.15s,
    transform 0.1s,
    border-color 0.15s,
    box-shadow 0.15s;
}
.pick:hover {
  filter: none;
}
.pick:active {
  transform: scale(0.92);
}
.pick.is-on {
  filter: none;
  border-color: var(--la-gold-2);
  box-shadow: 0 0 10px rgba(200, 170, 110, 0.45);
}
.badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  font-size: 12px;
  padding: 0 4px;
  border-radius: 6px;
  color: #1a1408;
  background: var(--la-gold-1);
}
.craft {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px 1px 1px;
  border-radius: 6px;
  border: 1px solid var(--la-gold-border);
}
.result-row {
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-left: 4px solid var(--q-color, #6b6b70);
  background: rgba(255, 255, 255, 0.02);
}
/* 缺的棋子变灰（灰度 + 压暗，不用透明度） */
.is-missing {
  filter: grayscale(1) brightness(0.55);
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
.q-mine {
  --q-color: #4fd1a5;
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
.q-chip--mine {
  background: var(--la-ok);
}
.lineup-name {
  font-size: var(--la-fs-title);
  font-weight: 700;
  color: #f4ecd6;
}
.fit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-size: var(--la-fs-xs);
  color: var(--la-gold-1);
}
.fit__bar {
  width: 72px;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.fit__bar i {
  display: block;
  height: 100%;
  background: var(--la-gold-2);
}
.q-a .q-chip,
.q-other .q-chip {
  background: linear-gradient(180deg, #ddd3b8, #9a8f72);
}
</style>
