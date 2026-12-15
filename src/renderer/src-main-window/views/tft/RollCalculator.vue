<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <NAlert type="info" class="mb-4" :show-icon="false">
          手动记录：看到别人拿了哪张卡就点「被拿 +」，自己有几张点「我有
          +」。剩余张数和追三概率会实时计算。不读取对手棋盘、不读游戏内存。
        </NAlert>

        <div class="mb-4 flex flex-wrap items-center gap-4">
          <label class="flex items-center gap-2 text-sm">
            等级
            <NInputNumber v-model:value="level" size="small" :min="1" :max="11" class="!w-[90px]" />
          </label>
          <label class="flex items-center gap-2 text-sm">
            准备刷的金币
            <NInputNumber
              v-model:value="gold"
              size="small"
              :min="0"
              :max="999"
              :step="10"
              class="!w-[110px]"
            />
          </label>
          <NRadioGroup v-model:value="target" size="small">
            <NRadioButton :value="3">二星（3 张）</NRadioButton>
            <NRadioButton :value="9">三星（9 张）</NRadioButton>
          </NRadioGroup>
          <NCheckbox v-model:checked="showLowCost">显示 1~3 费</NCheckbox>
          <NButton size="small" secondary @click="reset">清空记录</NButton>
          <NCheckbox v-model:checked="autoReset">新一局云顶自动清空</NCheckbox>
        </div>

        <div class="la-meta mb-3 text-xs">
          当前等级商店概率：
          <span v-for="(p, i) in levelOdds" :key="i" class="mr-2">{{ i + 1 }}费 {{ p }}%</span>
          · 每张卡池：30/25/18/10/9
        </div>

        <div v-for="cost in costs" :key="cost" class="mb-5">
          <div class="mb-2 flex items-center gap-2">
            <span class="font-bold">{{ cost }} 费</span>
            <span class="la-meta text-xs">
              共 {{ distinct[cost] }} 种，每种 {{ DEFAULT_POOL_SIZE[cost] }} 张；已记录被拿
              {{ takenOfCost(cost) }} 张
            </span>
          </div>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2">
            <div
              v-for="c in byCost(cost)"
              :key="c.heroId"
              class="flex items-center gap-2 rounded-md border p-2"
              :class="rowClass(c.heroId, cost)"
            >
              <TftChampionAvatar :champion="c" :size="40" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1">
                  <span class="truncate text-sm font-bold">{{ c.name }}</span>
                  <span class="text-[11px] opacity-70"
                    >剩 {{ result(c.heroId, cost).remaining }}</span
                  >
                </div>
                <div class="flex items-center gap-1 text-[11px]">
                  <span class="w-7 opacity-70">我有</span>
                  <NButton size="tiny" quaternary @click="adjust(owned, c.heroId, -1)">-</NButton>
                  <span class="w-4 text-center">{{ owned[c.heroId] ?? 0 }}</span>
                  <NButton size="tiny" quaternary @click="adjust(owned, c.heroId, 1)">+</NButton>
                </div>
                <div class="flex items-center gap-1 text-[11px]">
                  <span class="w-7 opacity-70">被拿</span>
                  <NButton size="tiny" quaternary @click="adjust(taken, c.heroId, -1)">-</NButton>
                  <span class="w-4 text-center">{{ taken[c.heroId] ?? 0 }}</span>
                  <NButton size="tiny" quaternary @click="adjust(taken, c.heroId, 1)">+</NButton>
                </div>
                <div class="text-[11px]">
                  <template v-if="!result(c.heroId, cost).possible">
                    <span class="text-red-500"
                      >卡池不够，追不到{{ target === 9 ? '三星' : '二星' }}</span
                    >
                  </template>
                  <template v-else>
                    <span class="whitespace-nowrap"
                      >{{ gold }} 金币成功率
                      <b>{{ percent(result(c.heroId, cost).successChance) }}</b></span
                    >
                    <span class="whitespace-nowrap"
                      >· 期望 {{ goldText(result(c.heroId, cost).expectedGold) }}</span
                    >
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { DEFAULT_POOL_SIZE, DEFAULT_SHOP_ODDS, calculateRoll } from '@shared/tft/odds'
import { countDistinctByCost, shopChampions } from '@shared/tft/tencent-data'
import {
  NAlert,
  NButton,
  NCheckbox,
  NInputNumber,
  NRadioButton,
  NRadioGroup,
  NScrollbar
} from 'naive-ui'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const { chess, load } = useTftData()

const level = ref(8)
const gold = ref(50)
const target = ref(9)
const showLowCost = ref(false)
const autoReset = ref(true)
const lcs = useLeagueClientStore()
const owned = reactive<Record<string, number>>({})
const taken = reactive<Record<string, number>>({})

const costs = computed(() => (showLowCost.value ? [1, 2, 3, 4, 5] : [4, 5]))
const shop = computed(() => shopChampions(chess.value))
const distinct = computed(() => countDistinctByCost(chess.value))
const byCost = (cost: number) => shop.value.filter((c) => c.cost === cost)
const levelOdds = computed(() => DEFAULT_SHOP_ODDS[level.value ?? 8] ?? [])

const takenOfCost = (cost: number) =>
  byCost(cost).reduce((sum, c) => sum + (taken[c.heroId] ?? 0), 0)

const adjust = (map: Record<string, number>, id: string, delta: number) => {
  map[id] = Math.max(0, Math.min(20, (map[id] ?? 0) + delta))
}

const reset = () => {
  for (const k of Object.keys(owned)) delete owned[k]
  for (const k of Object.keys(taken)) delete taken[k]
}

const result = (id: string, cost: number) => {
  const mine = taken[id] ?? 0
  return calculateRoll({
    level: level.value ?? 8,
    cost,
    owned: owned[id] ?? 0,
    takenByOthers: mine,
    sameCostTakenOthers: takenOfCost(cost) - mine,
    distinctChampions: distinct.value[cost] || 1,
    gold: gold.value ?? 0,
    target: target.value
  })
}

const rowClass = (id: string, cost: number) => {
  const r = result(id, cost)
  if (!r.possible) return 'border-red-500/40 bg-red-500/5'
  if ((taken[id] ?? 0) > 0 || (owned[id] ?? 0) > 0) return 'border-black/20 dark:border-white/20'
  return 'border-black/10 dark:border-white/10'
}

const percent = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.01 ? 2 : 1)}%`
const goldText = (v: number) => (Number.isFinite(v) ? `${Math.round(v)} 金币` : '—')

// 新的一局云顶开始时清空上局的记录
watch(
  () => lcs.gameflow.phase,
  (phase, prev) => {
    const isTft = lcs.gameflow.session?.gameData?.queue?.gameMode === 'TFT'
    if (autoReset.value && isTft && phase === 'GameStart' && prev !== 'GameStart') {
      reset()
    }
  }
)

onMounted(() => load())
</script>
