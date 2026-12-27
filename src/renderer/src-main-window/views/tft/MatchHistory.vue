<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="w-full px-6 py-5">
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <NButton size="small" secondary :loading="isLoading" :disabled="!puuid" @click="load">
            刷新
          </NButton>
          <!-- 1.6.72：好友战绩查询 -->
          <NSelect
            v-if="lcs.isConnected"
            v-model:value="targetPuuid"
            :options="friendOptions"
            filterable
            size="small"
            class="w-60!"
            placeholder="查看好友的云顶战绩"
          />
          <span class="la-meta text-xs">
            {{ viewingName ? `${viewingName} 的` : '' }}最近 {{ COUNT }} 局，来自客户端战绩<template
              v-if="!viewingName"
              >；每局结束后自动更新</template
            >
          </span>
        </div>

        <ClientEmptyState
          v-if="!puuid"
          title="云顶战绩需要游戏客户端"
          hint="连接后读取客户端本地的最近云顶对局，每局结束自动更新"
        />
        <NAlert v-else-if="error" type="warning" :show-icon="false" class="mb-3">
          战绩读取失败：{{ error }}
        </NAlert>

        <div v-if="summary.games" class="mb-4 grid grid-cols-4 gap-2">
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="la-meta text-xs">平均名次</div>
            <div class="text-[22px] font-bold">{{ summary.avgPlacement.toFixed(2) }}</div>
          </div>
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="la-meta text-xs">前四率</div>
            <div class="text-[22px] font-bold">{{ pct(summary.top4Rate) }}</div>
          </div>
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="la-meta text-xs">吃鸡率</div>
            <div class="text-[22px] font-bold">{{ pct(summary.firstRate) }}</div>
          </div>
          <div class="rounded-md bg-black/5 px-3 py-2 dark:bg-white/8">
            <div class="la-meta text-xs">统计局数</div>
            <div class="text-[22px] font-bold">{{ summary.games }}</div>
          </div>
        </div>

        <div v-if="summary.topTraits.length" class="mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span class="la-meta">常玩体系</span>
          <NTag
            v-for="t in summary.topTraits"
            :key="t.key"
            size="small"
            :bordered="false"
            :type="t.avgPlacement <= 4 ? 'success' : 'default'"
          >
            {{ traitName(t.key, t.name) }} {{ t.games }} 局 · 均 {{ t.avgPlacement.toFixed(1) }}
          </NTag>
        </div>

        <div v-if="isLoading && !games.length" class="py-10 text-center"><NSpin /></div>
        <NEmpty v-else-if="puuid && !games.length" description="还没有云顶对局" class="py-10" />

        <div class="tft-list">
          <div
            v-for="g in games"
            :key="g.matchId || g.at"
            class="flex items-center gap-3 rounded-md border border-black/10 p-2 dark:border-white/10"
          >
            <div
              class="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md font-bold text-white"
              :style="{ backgroundColor: placementColor(g.placement) }"
            >
              <span class="text-lg leading-none">{{ g.placement || '-' }}</span>
              <span class="text-xs font-normal text-[var(--la-text-2)]">名</span>
            </div>
            <div class="la-meta w-[92px] shrink-0 text-xs leading-relaxed">
              <div>{{ formatTime(g.at) }}</div>
              <div>{{ g.level }} 级 · {{ Math.round(g.durationSec / 60) }} 分钟</div>
            </div>
            <div class="min-w-0 flex-1">
              <div class="mb-1 flex flex-wrap gap-1">
                <span
                  v-for="t in g.traits.slice(0, 5)"
                  :key="t.key"
                  class="rounded px-1 text-xs"
                  :class="traitClass(t.style)"
                >
                  {{ t.units }} {{ traitName(t.key, t.name) }}
                </span>
              </div>
              <div class="flex flex-wrap gap-1">
                <div v-for="(u, i) in g.units" :key="i" class="flex flex-col items-center">
                  <TftChampionAvatar
                    no-patch
                    :champion="chessByKey.get(u.key)"
                    :fallback="u.key"
                    :size="32"
                    :star="u.star"
                  />
                  <div class="mt-px flex h-[10px] gap-px">
                    <img
                      v-for="(item, j) in u.items"
                      :key="j"
                      :src="equipByTftKey.get(tftKey(item))?.image"
                      :title="equipByTftKey.get(tftKey(item))?.name ?? item"
                      class="h-[10px] w-[10px] rounded-[2px]"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
            <NButton
              size="tiny"
              secondary
              :disabled="!g.units.length"
              title="把这局的阵容做成阵容码"
              @click="copyFromGame(g)"
            >
              复制阵容码
            </NButton>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  type TftHistoryGame,
  parseTftMatchHistory,
  summarizeTftHistory,
  tftKey,
  tftMatchHistoryPath
} from '@shared/tft/match-history'
import dayjs from 'dayjs'
import { NAlert, NButton, NEmpty, NScrollbar, NSelect, NSpin, NTag } from 'naive-ui'
import { useRoute } from 'vue-router'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'

import ClientEmptyState from '@main-window/components/ClientEmptyState.vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const COUNT = 20

const lc = useInstance(LeagueClientRenderer)
const lcs = useLeagueClientStore()
const { chess, traits, equips, load: loadTftData } = useTftData()
const { copyTeamCode } = useTeamCode()

const games = shallowRef<TftHistoryGame[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)

const myPuuid = computed(() => (lcs.isConnected ? (lcs.summoner.me?.puuid ?? null) : null))
// 1.6.72：可以查看好友的云顶战绩（好友工具里点「云顶」带 ?puuid= 进来，或在下拉里选）
const route = useRoute()
const targetPuuid = ref<string>('')
watch(
  () => route.query.puuid,
  (q) => {
    if (typeof q === 'string' && q) targetPuuid.value = q
  },
  { immediate: true }
)
const friendList = shallowRef<{ puuid: string; gameName: string; gameTag: string }[]>([])
watch(
  () => lcs.isConnected,
  async (c) => {
    friendList.value = []
    if (!c) return
    try {
      const { data } = await lc.api.chat.getFriends()
      friendList.value = ((data ?? []) as any[])
        .filter((f) => f?.puuid)
        .map((f) => ({ puuid: f.puuid, gameName: f.gameName ?? '', gameTag: f.gameTag ?? '' }))
        .sort((a, b) => a.gameName.localeCompare(b.gameName))
    } catch {
      friendList.value = []
    }
  },
  { immediate: true }
)
const friendOptions = computed(() => [
  { label: '我自己', value: '' },
  ...friendList.value.map((f) => ({
    label: f.gameTag ? `${f.gameName}#${f.gameTag}` : f.gameName,
    value: f.puuid
  }))
])
const puuid = computed(() => (myPuuid.value ? targetPuuid.value || myPuuid.value : null))
const viewingName = computed(() => {
  if (!targetPuuid.value || targetPuuid.value === myPuuid.value) return ''
  const f = friendList.value.find((x) => x.puuid === targetPuuid.value)
  if (f) return f.gameTag ? `${f.gameName}#${f.gameTag}` : f.gameName
  const q = route.query.name
  return typeof q === 'string' && q ? q : '好友'
})
const summary = computed(() => summarizeTftHistory(games.value))

const chessByKey = computed(() => new Map(chess.value.map((c) => [tftKey(c.heroId), c])))
const traitByKey = computed(() => new Map(traits.value.map((t) => [tftKey(t.traitKey), t])))
const equipByTftKey = computed(() => new Map(equips.value.map((e) => [tftKey(e.key), e])))

const traitName = (key: string, fallback: string) => traitByKey.value.get(key)?.name ?? fallback

const load = async () => {
  const id = puuid.value
  if (!id) return
  isLoading.value = true
  error.value = null
  try {
    const { data } = await lc.httpClient.get(tftMatchHistoryPath(id, COUNT))
    // 切换了查看对象就丢掉旧结果
    if (puuid.value === id) games.value = parseTftMatchHistory(data, id)
  } catch (e: any) {
    if (puuid.value === id) error.value = e?.message ?? String(e)
  } finally {
    if (puuid.value === id) isLoading.value = false
  }
}

const copyFromGame = (g: TftHistoryGame) => {
  const ids = g.units.map((u) => chessByKey.value.get(u.key)?.heroId).filter(Boolean) as string[]
  void copyTeamCode(ids)
}

const pct = (v: number) => `${(v * 100).toFixed(0)}%`
const formatTime = (ms: number) => (ms ? dayjs(ms).format('MM-DD HH:mm') : '-')

const placementColor = (p: number) =>
  p === 1 ? '#d4a017' : p <= 4 ? '#2f9e5b' : p <= 6 ? '#6b7280' : '#b45309'

const traitClass = (style: number) =>
  style >= 4
    ? 'bg-fuchsia-500/25'
    : style === 3
      ? 'bg-yellow-500/25'
      : style === 2
        ? 'bg-slate-400/25'
        : 'bg-amber-700/20'

watch(
  puuid,
  (id) => {
    games.value = []
    if (id) void load()
  },
  { immediate: true }
)

// 一局打完后客户端写入战绩需要几秒，结算阶段稍等再读
watch(
  () => lcs.gameflow.phase,
  (phase, prev) => {
    const isTft = lcs.gameflow.session?.gameData?.queue?.gameMode === 'TFT'
    if (isTft && (phase === 'EndOfGame' || phase === 'PreEndOfGame') && phase !== prev) {
      window.setTimeout(load, 5000)
    }
  }
)

onMounted(() => loadTftData())
</script>

<style scoped>
/* 1.6.72：铺满宽度，宽屏两列 */
.tft-list > * {
  min-width: 0;
  overflow: hidden;
}
.tft-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 760px), 1fr));
  gap: 8px;
}
</style>
