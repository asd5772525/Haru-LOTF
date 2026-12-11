<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[1100px] p-6">
        <div class="mb-2 font-bold">装备合成表</div>
        <div class="mb-6 overflow-x-auto">
          <table class="border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-1"></th>
                <th v-for="col in components" :key="col.key" class="p-1">
                  <img :src="col.image" :title="col.name" class="h-7 w-7 rounded" />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in components" :key="row.key">
                <th class="p-1">
                  <img :src="row.image" :title="row.name" class="h-7 w-7 rounded" />
                </th>
                <td v-for="col in components" :key="col.key" class="p-1 text-center">
                  <NTooltip v-if="combine(row.key, col.key)">
                    <template #trigger>
                      <img :src="combine(row.key, col.key)!.image" class="h-7 w-7 rounded" />
                    </template>
                    <div class="max-w-[260px] text-xs">
                      <div class="font-bold">{{ combine(row.key, col.key)!.name }}</div>
                      <div>{{ combine(row.key, col.key)!.effect }}</div>
                    </div>
                  </NTooltip>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="mb-2 flex items-center gap-2">
          <span class="font-bold">羁绊速查</span>
          <NInput
            v-model:value="keyword"
            size="small"
            clearable
            placeholder="搜索羁绊 / 英雄"
            class="!w-[200px]"
          />
        </div>
        <div class="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-2">
          <div
            v-for="t in filteredTraits"
            :key="t.kind + t.id"
            class="rounded-md border border-black/10 p-2 dark:border-white/10"
          >
            <div class="mb-1 flex items-center gap-2">
              <img v-if="t.image" :src="t.image" class="h-5 w-5" />
              <span class="font-bold">{{ t.name }}</span>
              <span class="text-[11px] opacity-50">{{ t.kind === 'race' ? '特质' : '职业' }}</span>
            </div>
            <div class="mb-1 flex flex-wrap gap-1">
              <TftChampionAvatar v-for="c in members(t)" :key="c.heroId" :champion="c" :size="26" />
            </div>
            <div v-for="l in t.levels" :key="l.count" class="text-[11px] leading-snug opacity-80">
              {{ l.text }}
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { type TftTrait, shopChampions } from '@shared/tft/tencent-data'
import { NInput, NScrollbar, NTooltip } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const { equips, traits, chess, load } = useTftData()
const keyword = ref('')

const components = computed(() => equips.value.filter((e) => e.type === '1'))

const recipes = computed(() => {
  const map = new Map<string, (typeof equips.value)[number]>()
  for (const e of equips.value) {
    if (e.formula.length === 2) {
      map.set([...e.formula].sort().join('|'), e)
    }
  }
  return map
})

const combine = (a: string, b: string) => recipes.value.get([a, b].sort().join('|')) ?? null

const shop = computed(() => shopChampions(chess.value))

const members = (t: TftTrait) =>
  shop.value
    .filter((c) => (t.kind === 'race' ? c.raceIds : c.jobIds).some((id) => traitMatches(t, id)))
    .sort((a, b) => a.cost - b.cost)

/** 英雄身上的羁绊 ID（如 DA_KDA19）对应羁绊表的 characterid */
const traitMatches = (t: TftTrait, id: string) =>
  id === t.id || (!!t.traitKey && t.traitKey.toLowerCase() === id.toLowerCase())

const filteredTraits = computed(() => {
  const kw = keyword.value.trim()
  const list = traits.value.filter((t) => members(t).length > 0 || t.levels.length > 0)
  if (!kw) return list
  return list.filter((t) => t.name.includes(kw) || members(t).some((c) => c.name.includes(kw)))
})

onMounted(() => load())
</script>
