<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-card mb-4 p-4">
          <div class="mb-2 flex items-center gap-2">
            <span class="text-sm font-bold text-[var(--la-gold-1)]">点选手上已有的棋子</span>
            <span class="la-meta text-xs">已选 {{ owned.length }}</span>
            <div class="flex-1" />
            <NCheckbox v-model:checked="showAll" size="small">显示全部费用</NCheckbox>
            <NButton size="tiny" quaternary :disabled="!owned.length" @click="owned = []"
              >清空</NButton
            >
          </div>
          <div v-for="cost in costs" :key="cost" class="mb-2 flex flex-wrap items-center gap-1.5">
            <span class="la-meta w-10 text-xs">{{ cost }} 费</span>
            <button
              v-for="c in byCost(cost)"
              :key="c.heroId"
              class="pick"
              :class="{ 'is-on': owned.includes(c.heroId) }"
              :title="c.name"
              @click="toggle(c.heroId)"
            >
              <TftChampionAvatar :champion="c" :size="38" />
            </button>
          </div>
          <div class="la-meta mt-1 text-xs">
            推荐范围：我的阵容里的阵容码 + 腾讯阵容库。只根据你点选的棋子计算，不读取游戏画面。
          </div>
        </div>

        <NEmpty
          v-if="owned.length && !results.length"
          description="没有包含这些英雄的阵容"
          class="py-8"
        />
        <div v-if="!owned.length" class="la-meta py-8 text-center text-sm">
          先在上面点选你拿到的英雄
        </div>

        <TransitionGroup name="la-list" tag="div" class="flex flex-col gap-2">
          <div v-for="r in results.slice(0, 15)" :key="r.key" class="la-card la-card--hover la-row">
            <div class="flex items-center gap-2">
              <span class="src-tag" :class="r.source === 'mine' ? 'is-mine' : ''">
                {{ r.source === 'mine' ? '我的' : r.quality || '腾讯' }}
              </span>
              <span class="flex-1 truncate font-bold" :title="r.name">{{ r.name }}</span>
              <span class="la-meta text-xs">
                命中 {{ r.matched.length }} 个<template v-if="r.stageLabel">
                  · 最贴近{{ r.stageLabel }}</template
                >
              </span>
              <TempoBadge v-if="r.lineup" :lineup="r.lineup" />
              <CopyButton :action="() => copy(r)" />
              <OverlayButton v-if="r.lineup" :lineup="r.lineup" />
              <OverlayButton v-else :title="r.name" :hero-ids="r.heroIds" />
              <NButton v-if="r.lineup" size="tiny" quaternary @click="toggleExpand(r.key)">
                {{ expanded.has(r.key) ? '收起' : '详情' }}
              </NButton>
            </div>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <div v-for="id in r.heroIds" :key="id" :class="{ 'opacity-35': !isMatched(r, id) }">
                <TftChampionAvatar
                  :champion="findChess(id)"
                  :fallback="id"
                  :size="32"
                  :carry="!!r.lineup && carryHeroIds(r.lineup).has(id)"
                />
              </div>
            </div>
            <Transition name="la-expand">
              <LineupDetail
                v-if="r.lineup && expanded.has(r.key)"
                :lineup="r.lineup"
                class="mt-3"
              />
            </Transition>
          </div>
        </TransitionGroup>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { normalizeCharacterId } from '@shared/tft/team-code'
import { carryHeroIds } from '@shared/tft/lineup-insights'
import { type TftLineup, scoreLineupsByOwned, shopChampions } from '@shared/tft/tencent-data'
import { NButton, NCheckbox, NEmpty, NScrollbar, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import CopyButton from './CopyButton.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const message = useMessage()
const { chess, lineups, load } = useTftData()
const { copyQuiet, ensureTeamPlanner } = useTeamCode()
const { list: mine, ensureLoaded, markUsed, backfillHeroes } = useMyLineups()

const showAll = ref(false)
const costs = computed(() => (showAll.value ? [1, 2, 3, 4, 5] : [4, 5]))
const shop = computed(() => shopChampions(chess.value))
const byCost = (cost: number) => shop.value.filter((c) => c.cost === cost)

const OWNED_KEY = 'tft-owned-heroes-v1'
const owned = ref<string[]>(JSON.parse(sessionStorage.getItem(OWNED_KEY) || '[]'))
const toggle = (id: string) => {
  owned.value = owned.value.includes(id)
    ? owned.value.filter((x) => x !== id)
    : [...owned.value, id]
  sessionStorage.setItem(OWNED_KEY, JSON.stringify(owned.value))
}

const looseChess = computed(
  () => new Map(chess.value.map((c) => [normalizeCharacterId(c.heroId), c]))
)
const findChess = (id: string) => looseChess.value.get(normalizeCharacterId(id))

const STAGE_LABEL = { early: '前期', mid: '过渡', final: '成型' } as const

interface Result {
  key: string
  source: 'mine' | 'tencent'
  name: string
  quality: string
  heroIds: string[]
  matched: string[]
  score: number
  stageLabel: string
  lineup?: TftLineup
  mine?: MyLineup
}

const results = computed<Result[]>(() => {
  if (!owned.value.length) return []
  // 我的阵容：转成只有「成型」阶段的阵容参与同一套打分；同分时排在腾讯阵容前
  const mineAsLineups = mine.value
    .filter((m) => m.heroIds.length)
    .map(
      (m) =>
        ({
          id: `mine:${m.id}`,
          name: m.name,
          quality: '',
          heroes: m.heroIds.map((heroId) => ({ heroId, equipment: [], star: 1, location: '' })),
          earlyHeroes: [],
          midHeroes: []
        }) as unknown as TftLineup
    )
  const scored = scoreLineupsByOwned([...mineAsLineups, ...lineups.value], owned.value)
  return scored
    .map((s): Result => {
      const isMine = s.lineup.id.startsWith('mine:')
      const m = isMine ? mine.value.find((x) => `mine:${x.id}` === s.lineup.id) : undefined
      const stageHeroes =
        s.stage === 'early'
          ? s.lineup.earlyHeroes
          : s.stage === 'mid'
            ? s.lineup.midHeroes
            : s.lineup.heroes
      return {
        key: s.lineup.id,
        source: (isMine ? 'mine' : 'tencent') as Result['source'],
        name: s.lineup.name,
        quality: s.lineup.quality,
        heroIds: [...new Set(stageHeroes.map((h) => h.heroId))],
        matched: s.matched,
        score: s.score + (isMine ? 0.01 : 0),
        stageLabel: isMine ? '' : STAGE_LABEL[s.stage],
        lineup: isMine ? undefined : s.lineup,
        mine: m
      }
    })
    .sort((a, b) => b.score - a.score)
})

const ownedNorm = computed(() => new Set(owned.value.map(normalizeCharacterId)))
const isMatched = (_r: Result, id: string) => ownedNorm.value.has(normalizeCharacterId(id))

const expanded = reactive(new Set<string>())
const toggleExpand = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))

const copy = async (r: Result) => {
  if (r.mine) {
    try {
      await navigator.clipboard.writeText(r.mine.code)
    } catch (e: any) {
      message.warning(`复制失败：${e?.message ?? e}`)
      return null
    }
    await markUsed(r.mine)
    return true
  } else if (r.lineup) {
    return copyQuiet(r.lineup.heroes.map((h) => h.heroId))
  }
  return null
}

onMounted(async () => {
  load()
  await ensureLoaded()
  ensureTeamPlanner().then(() => backfillHeroes())
})
</script>

<style scoped>
.pick {
  padding: 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  opacity: 0.55;
  filter: grayscale(0.6);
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
.src-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.08);
}
.src-tag.is-mine {
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
}
</style>
