<template>
  <div class="flex h-full w-full flex-col">
    <div class="mx-auto mt-4 flex w-full max-w-[980px] items-center gap-3 px-6">
      <div class="la-segmented">
        <button
          v-for="m in MODES"
          :key="m.key"
          class="la-segmented__item"
          :class="{ 'is-active': mode === m.key }"
          @click="setMode(m.key)"
        >
          {{ m.name }}
        </button>
      </div>
      <span class="la-meta text-xs">{{ MODES.find((m) => m.key === mode)?.hint }}</span>
    </div>

    <div class="min-h-0 flex-1">
      <KeepAlive>
        <OwnedRecommend v-if="mode === 'owned'" />
        <ItemRecommend v-else-if="mode === 'items'" />
        <NScrollbar v-else class="relative h-full max-w-full">
          <div class="mx-auto max-w-[980px] p-6">
            <!-- 棋子 -->
            <div class="la-card mb-3 p-4">
              <div class="mb-2 flex items-center gap-2">
                <span class="text-sm font-bold text-[var(--la-gold-1)]">① 手上的棋子</span>
                <span class="la-meta text-xs">已选 {{ owned.length }}</span>
                <div class="flex-1" />
                <NCheckbox v-model:checked="showAllCosts" size="small">显示全部费用</NCheckbox>
                <NButton size="tiny" quaternary :disabled="!owned.length" @click="owned = []"
                  >清空</NButton
                >
              </div>
              <div
                v-for="cost in costs"
                :key="cost"
                class="mb-1.5 flex flex-wrap items-center gap-1.5"
              >
                <span class="la-meta w-10 text-xs">{{ cost }} 费</span>
                <button
                  v-for="c in byCost(cost)"
                  :key="c.heroId"
                  class="pick"
                  :class="{ 'is-on': owned.includes(c.heroId) }"
                  :title="c.name"
                  @click="toggleHero(c.heroId)"
                >
                  <TftChampionAvatar :champion="c" :size="avatar(36)" />
                </button>
              </div>
            </div>

            <!-- 装备 -->
            <div class="la-card mb-4 p-4">
              <div class="mb-2 flex items-center gap-2">
                <span class="text-sm font-bold text-[var(--la-gold-1)]">② 手上的装备</span>
                <span class="la-meta text-xs">已选 {{ items.length + parts.length }}</span>
                <div class="flex-1" />
                <NButton
                  size="tiny"
                  quaternary
                  :disabled="!items.length && !parts.length"
                  @click="((items = []), (parts = []))"
                  >清空</NButton
                >
              </div>
              <div class="la-segmented mb-2">
                <button
                  v-for="g in itemGroups"
                  :key="g.type"
                  class="la-segmented__item"
                  :class="{ 'is-active': itemGroup === g.type }"
                  @click="itemGroup = g.type"
                >
                  {{ g.name }}
                  <span v-if="countInGroup(g.type)" class="text-[var(--la-gold-1)]">
                    {{ countInGroup(g.type) }}</span
                  >
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <template v-if="itemGroup === '1'">
                  <button
                    v-for="e in groupItems"
                    :key="e.id"
                    class="pick"
                    :class="{ 'is-on': partCount(e.id) > 0 }"
                    :title="`${e.name}（右键减一）`"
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
                    class="pick"
                    :class="{ 'is-on': items.includes(e.id) }"
                    :title="`${e.name}：${e.effect}`"
                    @click="toggleItem(e.id)"
                  >
                    <img :src="e.image" class="h-8 w-8 rounded" loading="lazy" />
                  </button>
                </template>
              </div>
              <div v-if="crafted.length" class="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <span class="la-meta">散件能合成：</span>
                <span v-for="e in crafted" :key="e.id" class="craft" :title="e.effect">
                  <img :src="e.image" class="h-5 w-5 rounded" />{{ e.name }}
                </span>
              </div>
              <div class="la-meta mt-2 text-xs">
                打分：每个命中的英雄 1 分（前期/过渡阶段略加权），每件用得上的装备 0.8
                分（散件合成的减半）。只按你点选的内容计算，不读取游戏画面，不含胜率。
              </div>
            </div>

            <div
              v-if="!owned.length && !items.length && !parts.length"
              class="la-meta py-8 text-center text-sm"
            >
              先点选手上的棋子和装备，两边都选结果更准
            </div>
            <NEmpty v-else-if="!results.length" description="没有匹配的阵容" class="py-8" />

            <TransitionGroup name="la-list" tag="div" class="la-row-list">
              <div
                v-for="r in results.slice(0, 15)"
                :key="r.lineup.id"
                class="result-row la-row"
                :class="qualityClass(r.lineup.quality)"
              >
                <div class="flex items-center gap-2">
                  <span class="q-chip">{{ r.lineup.quality || '-' }}</span>
                  <span class="lineup-name min-w-0 flex-1 truncate" :title="r.lineup.name">{{
                    r.lineup.name
                  }}</span>
                  <TempoBadge :lineup="r.lineup" />
                  <span class="score" :title="`棋子 ${r.championScore} · 装备 ${r.itemScore}`">
                    {{ r.score.toFixed(1) }}
                  </span>
                  <CopyButton :action="() => copyQuiet(r.lineup.heroes.map((h) => h.heroId))" />
                  <OverlayButton :lineup="r.lineup" />
                  <NButton size="tiny" quaternary @click="toggleExpand(r.lineup.id)">
                    {{ expanded.has(r.lineup.id) ? '收起' : '详情' }}
                  </NButton>
                </div>
                <div class="la-meta mt-1 pl-1 text-[11px]">
                  棋子命中 {{ r.matchedHeroes.length }} 个<template v-if="r.matchedHeroes.length">
                    （最贴近{{ STAGE_LABEL[r.stage] }}）</template
                  >
                  · 装备命中 {{ r.itemMatches.length }} 件
                </div>
                <div class="mt-2 flex flex-wrap items-end gap-1.5">
                  <div
                    v-for="h in uniqueHeroes(r.lineup)"
                    :key="h.heroId"
                    :class="{ 'opacity-35': !isOwned(h.heroId) }"
                  >
                    <TftChampionAvatar
                      :champion="chessById.get(h.heroId)"
                      :fallback="h.heroId"
                      :size="avatar(32)"
                      :carry="carryOf(r.lineup).has(h.heroId)"
                    />
                  </div>
                </div>
                <div v-if="r.itemMatches.length" class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <div
                    v-for="(m, i) in r.itemMatches"
                    :key="i"
                    class="flex items-center gap-1 text-xs"
                  >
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
                  <LineupDetail v-if="expanded.has(r.lineup.id)" :lineup="r.lineup" class="mt-3" />
                </Transition>
              </div>
            </TransitionGroup>
          </div>
        </NScrollbar>
      </KeepAlive>
    </div>
  </div>
</template>

<script setup lang="ts">
import { normalizeCharacterId } from '@shared/tft/team-code'
import { carryHeroIds, scoreLineupsCombined } from '@shared/tft/lineup-insights'
import {
  type TftLineup,
  craftableFromComponents,
  equipGroupType,
  shopChampions
} from '@shared/tft/tencent-data'
import { NButton, NCheckbox, NEmpty, NScrollbar } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CopyButton from './CopyButton.vue'
import ItemRecommend from './ItemRecommend.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import OwnedRecommend from './OwnedRecommend.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'CombinedRecommend' })

const MODES = [
  { key: 'combined', name: '综合（棋子 + 装备）', hint: '一次看两边的契合度' },
  { key: 'owned', name: '只按棋子', hint: '原「按棋子选」，含我的阵容' },
  { key: 'items', name: '只按装备', hint: '原「按装备选」' }
] as const
type Mode = (typeof MODES)[number]['key']

const route = useRoute()
const router = useRouter()
const mode = ref<Mode>('combined')
watch(
  () => route.query.mode,
  (m) => {
    if (route.name === 'tft' && (m === 'owned' || m === 'items' || m === 'combined')) mode.value = m
  },
  { immediate: true }
)
const setMode = (m: Mode) => {
  mode.value = m
  void router.replace({
    name: 'tft',
    params: { section: 'lineups' },
    query: { view: 'hand', mode: m }
  })
}

const STAGE_LABEL = { early: '前期', mid: '过渡', final: '成型' } as const

const { chess, chessById, lineups, equips, load } = useTftData()
const { copyQuiet } = useTeamCode()
const { avatar } = useDensity()

// 与「只按棋子」「只按装备」共用已选内容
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
  sessionStorage.setItem(
    ITEMS_KEY,
    JSON.stringify({ ...prev, items: items.value, parts: parts.value })
  )
})

const showAllCosts = ref(false)
const costs = computed(() => (showAllCosts.value ? [1, 2, 3, 4, 5] : [4, 5]))
const shop = computed(() => shopChampions(chess.value))
const byCost = (cost: number) => shop.value.filter((c) => c.cost === cost)
const toggleHero = (id: string) =>
  (owned.value = owned.value.includes(id)
    ? owned.value.filter((x) => x !== id)
    : [...owned.value, id])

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
  if (i >= 0) parts.value = parts.value.filter((_, j) => j !== i)
}
const toggleItem = (id: string) =>
  (items.value = items.value.includes(id)
    ? items.value.filter((x) => x !== id)
    : [...items.value, id])
const crafted = computed(() => craftableFromComponents(equips.value, parts.value))

const results = computed(() =>
  scoreLineupsCombined(
    lineups.value,
    { owned: owned.value, items: items.value, crafted: crafted.value.map((e) => e.id) },
    equips.value,
    chess.value
  )
)

const ownedNorm = computed(() => new Set(owned.value.map(normalizeCharacterId)))
const isOwned = (id: string) => ownedNorm.value.has(normalizeCharacterId(id))
const uniqueHeroes = (l: TftLineup) => {
  const seen = new Set<string>()
  return l.heroes.filter((h) => !seen.has(h.heroId) && seen.add(h.heroId))
}
const carryOf = (l: TftLineup) => carryHeroIds(l)
const qualityClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q === 'S' ? 'q-s' : q === 'A' ? 'q-a' : 'q-other'

const expanded = reactive(new Set<string>())
const toggleExpand = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))

onMounted(() => load())
</script>

<style scoped>
.pick {
  position: relative;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  opacity: 0.55;
  filter: grayscale(0.5);
  transition:
    opacity 0.15s,
    filter 0.15s,
    transform 0.1s,
    border-color 0.15s,
    box-shadow 0.15s;
}
.pick:hover {
  opacity: 0.9;
  filter: none;
}
.pick:active {
  transform: scale(0.92);
}
.pick.is-on {
  opacity: 1;
  filter: none;
  border-color: var(--la-gold-2);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.45);
}
.badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  font-size: 10px;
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
  font-size: 11px;
  font-weight: 700;
  text-align: center;
  color: #1a1405;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.lineup-name {
  font-size: 15px;
  font-weight: 700;
  color: #f4ecd6;
}
.score {
  flex-shrink: 0;
  min-width: 34px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
}
/* 评级角标：S 档金色渐变，A 及以下浅铜色 */
.q-a .q-chip,
.q-chip.q-a,
.q-other .q-chip,
.q-chip.q-other {
  background: linear-gradient(180deg, #ddd3b8, #9a8f72);
}
</style>
