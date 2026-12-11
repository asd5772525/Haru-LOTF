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
          <NSelect
            v-model:value="heroFilter"
            size="small"
            filterable
            clearable
            placeholder="按英雄找阵容"
            :options="heroOptions"
            class="!w-[170px]"
          />
          <NCheckbox v-model:checked="onlyFavorites">只看收藏（{{ favorites.size }}）</NCheckbox>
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

        <div
          v-if="heroFilter && heroStats"
          class="mb-3 flex flex-wrap items-center gap-2 rounded-md bg-black/5 p-2 text-xs dark:bg-white/8"
        >
          <TftChampionAvatar :champion="chessById.get(heroFilter)" :size="32" />
          <span>
            {{ chessById.get(heroFilter)?.name }} 出现在 {{ filtered.length }} 个推荐阵容里<template
              v-if="heroStats.carried"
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
          v-else-if="!filtered.length"
          :description="onlyFavorites ? '还没有收藏的阵容，点阵容名前的 ☆ 收藏' : '没有匹配的阵容'"
          class="py-10"
        />

        <div class="flex flex-col gap-2">
          <div
            v-for="(l, index) in filtered"
            :key="l.id"
            class="rounded-md border border-black/10 p-3 dark:border-white/10"
          >
            <div class="flex items-center gap-2">
              <span class="w-6 text-right text-xs opacity-50">{{ index + 1 }}</span>
              <button
                class="cursor-pointer text-base leading-none"
                :class="isFavorite(l) ? 'text-yellow-500' : 'opacity-30 hover:opacity-70'"
                :title="isFavorite(l) ? '取消收藏' : '收藏这个阵容'"
                @click="toggleFavorite(l)"
              >
                {{ isFavorite(l) ? '★' : '☆' }}
              </button>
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
  NCheckbox,
  NEmpty,
  NInput,
  NScrollbar,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui'
import { type TftLineup, heroItemStats, shopChampions } from '@shared/tft/tencent-data'
import { computed, onMounted, reactive, ref } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const { lineups, chess, chessById, equipByKey, meta, savedAt, isLoading, error, fromCache, load } =
  useTftData()
const { copyTeamCode, lcs } = useTeamCode()
const gameflow = useInstance(AutoGameflowRenderer)
const gameflowStore = useAutoGameflowStore()

const keyword = ref('')
const qualityFilter = ref('all')
const heroFilter = ref<string | null>(null)

const heroOptions = computed(() =>
  shopChampions(chess.value)
    .slice()
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh'))
    .map((c) => ({ label: `${c.name}（${c.cost}费）`, value: c.heroId }))
)

const heroStats = computed(() =>
  heroFilter.value ? heroItemStats(lineups.value, heroFilter.value) : null
)
const qualityOptions = [
  { label: '全部评级', value: 'all' },
  { label: 'S 及以上', value: 'S' },
  { label: 'A 及以上', value: 'A' }
]

// 收藏：按阵容 ID 和名称记录，腾讯更新阵容 ID 后仍能按名称认出来
const FAVORITES_KEY = 'tft-lineup-favorites-v1'
const loadFavorites = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]')
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}
const favorites = reactive(new Set<string>(loadFavorites()))
const onlyFavorites = ref(false)
const isFavorite = (l: TftLineup) => favorites.has(`id:${l.id}`) || favorites.has(`name:${l.name}`)
const toggleFavorite = (l: TftLineup) => {
  if (isFavorite(l)) {
    favorites.delete(`id:${l.id}`)
    favorites.delete(`name:${l.name}`)
  } else {
    favorites.add(`id:${l.id}`)
    favorites.add(`name:${l.name}`)
  }
  localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]))
}

const expanded = reactive(new Set<string>())
const toggle = (id: string) => (expanded.has(id) ? expanded.delete(id) : expanded.add(id))

const qualityType = (q: string) =>
  q.startsWith('SS') ? 'error' : q === 'S' ? 'warning' : q === 'A' ? 'info' : 'default'

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return lineups.value.filter((l) => {
    if (onlyFavorites.value && !isFavorite(l)) return false
    if (heroFilter.value && !l.heroes.some((h) => h.heroId === heroFilter.value)) return false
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
