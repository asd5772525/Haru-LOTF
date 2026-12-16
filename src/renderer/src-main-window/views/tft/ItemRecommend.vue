<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-3 flex items-center gap-2">
            <div class="la-segmented">
              <button
                v-for="m in MODES"
                :key="m.key"
                class="la-segmented__item"
                :class="{ 'is-active': mode === m.key }"
                @click="mode = m.key"
              >
                {{ m.name }}
              </button>
            </div>
            <span class="la-meta text-xs">已选 {{ picked.length }}</span>
            <div class="flex-1" />
            <NButton size="tiny" quaternary :disabled="!picked.length" @click="clear">清空</NButton>
          </div>

          <template v-if="mode === 'parts'">
            <div class="la-meta mb-1 text-xs">点选手里的散件，同一件可点多次（右键减一）</div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="e in components"
                :key="e.id"
                class="pick"
                :class="{ 'is-on': countOf(e.id) > 0 }"
                :title="e.name"
                @click="add(e.id)"
                @contextmenu.prevent="remove(e.id)"
              >
                <img :src="e.image" class="h-9 w-9 rounded" />
                <span v-if="countOf(e.id) > 1" class="badge">×{{ countOf(e.id) }}</span>
              </button>
            </div>
            <div v-if="crafted.length" class="mt-3">
              <div class="mb-1 text-xs text-[var(--la-gold-1)]">能合成</div>
              <div class="flex flex-wrap gap-1.5">
                <div
                  v-for="e in crafted"
                  :key="e.id"
                  class="craft"
                  :title="`${e.name}：${e.effect}`"
                >
                  <img :src="e.image" class="h-7 w-7 rounded" />
                  <span class="text-xs">{{ e.name }}</span>
                </div>
              </div>
            </div>
          </template>

          <template v-else>
            <div v-for="g in groups" :key="g.type" class="mb-2">
              <div class="la-meta mb-1 text-xs">{{ g.name }}</div>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="e in g.items"
                  :key="e.id"
                  class="pick"
                  :class="{ 'is-on': picked.includes(e.id) }"
                  :title="`${e.name}：${e.effect}`"
                  @click="toggle(e.id)"
                >
                  <img :src="e.image" class="h-9 w-9 rounded" loading="lazy" />
                </button>
              </div>
            </div>
          </template>
          <div class="la-meta mt-2 text-xs">
            推荐依据：腾讯阵容里英雄的推荐出装（光明版按普通版算，纹章看阵容里有没有对应羁绊）。不含胜率。
          </div>
        </div>

        <div v-if="!picked.length" class="la-meta py-8 text-center text-sm">
          先在上面点选你手里的装备
        </div>
        <NEmpty v-else-if="!results.length" description="没有用得上这些装备的阵容" class="py-8" />

        <TransitionGroup name="la-list" tag="div" class="flex flex-col gap-2">
          <div
            v-for="r in results.slice(0, 15)"
            :key="r.lineup.id"
            class="la-card la-card--hover la-row"
          >
            <div class="flex items-center gap-2">
              <span class="q-tag">{{ r.lineup.quality || '-' }}</span>
              <span class="flex-1 truncate font-bold" :title="r.lineup.name">{{
                r.lineup.name
              }}</span>
              <TempoBadge :lineup="r.lineup" />
              <CopyButton :action="() => copy(r.lineup)" />
              <OverlayButton :lineup="r.lineup" />
              <NButton size="tiny" quaternary @click="toggleExpand(r.lineup.id)">
                {{ expanded.has(r.lineup.id) ? '收起' : '详情' }}
              </NButton>
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <div v-for="(m, i) in r.matches" :key="i" class="flex items-center gap-1.5 text-xs">
                <img :src="equipById.get(m.equipId)?.image" class="h-6 w-6 rounded" />
                <template v-if="m.heroId">
                  <span class="la-meta">给</span>
                  <TftChampionAvatar
                    :champion="findChess(m.heroId)"
                    :fallback="m.heroId"
                    :size="26"
                  />
                  <span>{{ findChess(m.heroId)?.name ?? m.heroId }}</span>
                  <span v-if="m.kind === 'craft'" class="la-meta">（可合成）</span>
                </template>
                <span v-else class="opacity-80">阵容里有这个羁绊，可多凑一层</span>
              </div>
            </div>
            <Transition name="la-expand">
              <LineupDetail v-if="expanded.has(r.lineup.id)" :lineup="r.lineup" class="mt-3" />
            </Transition>
          </div>
        </TransitionGroup>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import {
  type TftLineup,
  craftableFromComponents,
  equipGroupType,
  scoreLineupsByItems
} from '@shared/tft/tencent-data'
import { NButton, NEmpty, NScrollbar } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'ItemRecommend' })

const MODES = [
  { key: 'items', name: '成装 / 纹章 / 神器' },
  { key: 'parts', name: '散件' }
] as const
type Mode = (typeof MODES)[number]['key']

const { chess, lineups, equips, load } = useTftData()
const { copyQuiet } = useTeamCode()

const STORE = 'tft-items-pick-v1'
const saved = JSON.parse(sessionStorage.getItem(STORE) || '{}')
const mode = ref<Mode>(saved.mode === 'parts' ? 'parts' : 'items')
const pickedItems = ref<string[]>(saved.items ?? [])
const pickedParts = ref<string[]>(saved.parts ?? [])
watch([mode, pickedItems, pickedParts], () =>
  sessionStorage.setItem(
    STORE,
    JSON.stringify({ mode: mode.value, items: pickedItems.value, parts: pickedParts.value })
  )
)

const picked = computed(() => (mode.value === 'parts' ? pickedParts.value : pickedItems.value))
const equipById = computed(() => new Map(equips.value.map((e) => [e.id, e])))
const components = computed(() => equips.value.filter((e) => e.type === '1'))
const groups = computed(() =>
  [
    { type: '2', name: '成装' },
    { type: '5', name: '纹章' },
    { type: '3', name: '光明装备' },
    { type: '6', name: '神器' }
  ]
    .map((g) => ({ ...g, items: equips.value.filter((e) => equipGroupType(e) === g.type) }))
    .filter((g) => g.items.length)
)

const countOf = (id: string) => pickedParts.value.filter((x) => x === id).length
const add = (id: string) => (pickedParts.value = [...pickedParts.value, id])
const remove = (id: string) => {
  const i = pickedParts.value.lastIndexOf(id)
  if (i >= 0) pickedParts.value = pickedParts.value.filter((_, j) => j !== i)
}
const toggle = (id: string) =>
  (pickedItems.value = pickedItems.value.includes(id)
    ? pickedItems.value.filter((x) => x !== id)
    : [...pickedItems.value, id])
const clear = () => (mode.value === 'parts' ? (pickedParts.value = []) : (pickedItems.value = []))

const crafted = computed(() =>
  mode.value === 'parts' ? craftableFromComponents(equips.value, pickedParts.value) : []
)

const results = computed(() =>
  mode.value === 'parts'
    ? scoreLineupsByItems(
        lineups.value,
        [],
        equips.value,
        chess.value,
        crafted.value.map((e) => e.id)
      )
    : scoreLineupsByItems(lineups.value, pickedItems.value, equips.value, chess.value)
)

const chessByHero = computed(() => new Map(chess.value.map((c) => [c.heroId, c])))
const findChess = (id: string) => chessByHero.value.get(id)

const expanded = reactive(new Set<string>())
const toggleExpand = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))
const copy = (l: TftLineup) => copyQuiet(l.heroes.map((h) => h.heroId))

onMounted(() => load())
</script>

<style scoped>
.pick {
  position: relative;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  opacity: 0.55;
  transition:
    opacity 0.15s,
    transform 0.1s,
    border-color 0.15s,
    box-shadow 0.15s;
}
.pick:hover {
  opacity: 0.9;
}
.pick:active {
  transform: scale(0.92);
}
.pick.is-on {
  opacity: 1;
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
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px 2px 2px;
  border-radius: 6px;
  border: 1px solid var(--la-gold-border);
  background: rgba(212, 175, 55, 0.06);
}
.q-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.08);
}
</style>
