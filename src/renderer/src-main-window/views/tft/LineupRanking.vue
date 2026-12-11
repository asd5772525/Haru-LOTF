<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <NInput
            v-model:value="keyword"
            size="small"
            clearable
            placeholder="搜索阵容名 / 英雄"
            class="!w-[220px]"
          />
          <NSelect
            v-model:value="qualityFilter"
            size="small"
            :options="qualityOptions"
            class="!w-[120px]"
          />
          <NButton size="small" secondary :loading="isLoading" @click="load(true)">刷新</NButton>
          <label class="flex items-center gap-1 text-xs">
            <NSwitch
              size="small"
              :value="gameflowStore.settings.autoAcceptEnabled"
              @update:value="(val: boolean) => gameflow.setAutoAcceptEnabled(val)"
            />
            自动接受对局
          </label>
          <span class="text-xs opacity-60">
            数据：腾讯官方阵容库
            <template v-if="meta">· {{ meta.season }} · 版本 {{ meta.version }}</template>
            <template v-if="savedAt"> · 获取于 {{ new Date(savedAt).toLocaleString() }}</template>
            <template v-if="fromCache">（网络失败，显示缓存）</template>
          </span>
        </div>

        <NAlert v-if="error && !lineups.length" type="warning" class="mb-3" :show-icon="false">
          阵容数据获取失败：{{ error }}
        </NAlert>
        <NAlert v-if="!lcs.isConnected" type="info" class="mb-3" :show-icon="false">
          连接客户端后可一键复制阵容码，在云顶「阵容规划器」里粘贴后，商店会高亮提醒拿这些英雄。
        </NAlert>

        <div v-if="isLoading && !lineups.length" class="py-10 text-center"><NSpin /></div>
        <NEmpty v-else-if="!filtered.length" description="没有匹配的阵容" class="py-10" />

        <div class="flex flex-col gap-2">
          <div
            v-for="(l, index) in filtered"
            :key="l.id"
            class="rounded-md border border-black/10 p-3 dark:border-white/10"
          >
            <div class="flex items-center gap-2">
              <span class="w-6 text-right text-xs opacity-50">{{ index + 1 }}</span>
              <NTag size="small" :type="qualityType(l.quality)" :bordered="false" strong>
                {{ l.quality || '-' }}
              </NTag>
              <span class="flex-1 truncate font-bold" :title="l.name">{{ l.name }}</span>
              <span v-if="l.needLevel" class="text-xs opacity-60">{{ l.needLevel }} 级成型</span>
              <NButton
                size="tiny"
                type="primary"
                secondary
                @click="copyTeamCode(l.heroes.map((h) => h.heroId))"
              >
                复制阵容码
              </NButton>
              <NButton size="tiny" quaternary @click="toggle(l.id)">
                {{ expanded.has(l.id) ? '收起' : '详情' }}
              </NButton>
            </div>
            <div class="mt-2 flex flex-wrap gap-2 pl-8">
              <div
                v-for="h in l.heroes"
                :key="h.heroId + h.location"
                class="flex flex-col items-center"
              >
                <TftChampionAvatar
                  :champion="chessById.get(h.heroId)"
                  :fallback="h.heroId"
                  :size="42"
                  :star="l.coreHeroIds.includes(h.heroId) ? 3 : undefined"
                />
                <div class="mt-0.5 flex h-[14px] gap-px">
                  <img
                    v-for="(e, i) in h.equipment"
                    :key="i"
                    :src="equipByKey.get(e)?.image"
                    :title="equipByKey.get(e)?.name ?? e"
                    class="h-[14px] w-[14px] rounded-sm"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
            <div v-if="expanded.has(l.id)" class="mt-2 pl-8 text-xs leading-relaxed opacity-80">
              <div v-if="l.earlyRound || l.midRound" class="mb-1">
                前期成型回合 {{ l.earlyRound || '-' }} · 中期成型回合 {{ l.midRound || '-' }}
              </div>
              <div v-if="l.equipmentInfo" class="whitespace-pre-wrap">{{ l.equipmentInfo }}</div>
              <div class="mt-1 opacity-60">作者 {{ l.author || '-' }} · 更新 {{ l.updatedAt }}</div>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import {
  NAlert,
  NButton,
  NEmpty,
  NInput,
  NScrollbar,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const { lineups, chessById, equipByKey, meta, savedAt, isLoading, error, fromCache, load } =
  useTftData()
const { copyTeamCode, lcs } = useTeamCode()
const gameflow = useInstance(AutoGameflowRenderer)
const gameflowStore = useAutoGameflowStore()

const keyword = ref('')
const qualityFilter = ref('all')
const qualityOptions = [
  { label: '全部评级', value: 'all' },
  { label: 'S 及以上', value: 'S' },
  { label: 'A 及以上', value: 'A' }
]

const expanded = reactive(new Set<string>())
const toggle = (id: string) => (expanded.has(id) ? expanded.delete(id) : expanded.add(id))

const qualityType = (q: string) =>
  q.startsWith('SS') ? 'error' : q === 'S' ? 'warning' : q === 'A' ? 'info' : 'default'

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return lineups.value.filter((l) => {
    if (qualityFilter.value === 'S' && !l.quality.startsWith('S')) return false
    if (qualityFilter.value === 'A' && !(l.quality.startsWith('S') || l.quality === 'A'))
      return false
    if (!kw) return true
    if (l.name.toLowerCase().includes(kw)) return true
    return l.heroes.some((h) => chessById.value.get(h.heroId)?.name.includes(kw))
  })
})

onMounted(() => load())
</script>
