<template>
  <!-- 海克斯大乱斗英雄胜率榜（掌盟国服数据，按官方名次） -->
  <div class="rank">
    <div class="rank__head">
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        placeholder="搜英雄"
        class="rank__search"
      />
      <span class="dim small nowrap">
        <template v-if="loading">正在读取…</template>
        <template v-else-if="rank">
          掌盟国服 · {{ formatDate(rank.statDate) }}{{ rank.stale ? '（上次缓存）' : '' }}
        </template>
      </span>
      <span class="dim small nowrap">点表头排序 · 点英雄看出装</span>
      <div class="spacer" />
      <button class="link" :disabled="loading" v-tip="'重新获取掌盟数据'" @click="load(true)">刷新</button>
    </div>


    <div v-if="!rank && !loading" class="la-card empty">
      没拿到海克斯大乱斗胜率榜。
      <button class="link" @click="load(true)">重试</button>
    </div>
    <div v-else-if="!rank" class="la-card empty">正在读取海克斯大乱斗胜率榜…</div>

    <div v-else class="la-card table">
      <div class="row row--head">
        <button
          v-for="c in HEAD_COLS"
          :key="c.key"
          class="th"
          :class="{ 'is-on': sortKey === c.key }"
          v-tip="`点击按${c.label}排序，再点一次反向`"
          @click="clickSort(c.key)"
        >
          {{ c.label }}<span class="th__arrow">{{ sortKey === c.key ? (sortAsc ? '▲' : '▼') : '⇅' }}</span>
        </button>
        <span v-tip="'官网最新版本公告里的海克斯大乱斗改动'">本版本</span>
      </div>
      <div
        v-for="h in rows"
        :key="h.championId"
        class="row"
        role="button"
        tabindex="0"
        v-tip="`查看 ${championName(h.championId)} 的出装和强化`"
        @click="emit('pick', h.championId)"
        @keydown.enter="emit('pick', h.championId)"
      >
        <span class="rank__no" :class="{ top: h.rank <= 10 }">{{ h.rank }}</span>
        <span class="hero">
          <ChampionIcon
            v-if="lcs.gameData.champions[h.championId]"
            class="hero__icon"
            round
            :champion-id="h.championId"
          />
          <img
            v-else-if="heroOf(h.championId)"
            class="hero__icon hero__icon--img"
            :src="`https://game.gtimg.cn/images/lol/act/img/champion/${heroOf(h.championId)!.alias}.png`"
            loading="lazy"
          />
          <span v-else class="hero__icon" />
          <span class="hero__name">{{ championName(h.championId) }}</span>
          <span v-if="championTitle(h.championId)" class="hero__title">{{
            championTitle(h.championId)
          }}</span>
        </span>
        <span class="num" :class="{ good: h.winRate >= 0.53, bad: h.winRate < 0.47 }">
          {{ (h.winRate * 100).toFixed(1) }}%
        </span>
        <span class="num dim">{{ (h.pickRate * 100).toFixed(1) }}%</span>
        <span>
          <span
            v-if="changes.get(h.championId)"
            class="tag"
            :class="tagClass(changes.get(h.championId)!.tag)"
            v-tip="changes.get(h.championId)!.lines.join('\n')"
          >
            {{ changes.get(h.championId)!.tag ?? '调整' }}
          </span>
        </span>
      </div>
      <div v-if="!rows.length" class="empty dim">没有匹配的英雄</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import type { Hero } from '@shared/data-sources/gtimg'
import type { PatchTag } from '@shared/haru/news'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { NInput } from 'naive-ui'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'

import { useHaruNews } from '@main-window/composables/useHaruNews'

const emit = defineEmits<{ pick: [championId: number] }>()

const ipc = useInstance(AkariIpcRenderer)
const lcs = useLeagueClientStore()
const { latestChampionChanges: changes, loadPatchNotes } = useHaruNews()

const rank = shallowRef<AramHeroRank | null>(null)
const loading = ref(false)
const keyword = ref('')

// 点表头排序：名次 / 英雄默认升序，胜率 / 登场率默认降序；再点同一列反向
const HEAD_COLS = [
  { key: 'rank', label: '名次', asc: true },
  { key: 'hero', label: '英雄', asc: true },
  { key: 'win', label: '胜率', asc: false },
  { key: 'pick', label: '登场率', asc: false }
] as const
type SortKey = (typeof HEAD_COLS)[number]['key']
const SORT_STORE = 'haru-aram-rank-sort-v2'
const saved = (localStorage.getItem(SORT_STORE) ?? '').split(':')
const sortKey = ref<SortKey>(
  (HEAD_COLS.find((c) => c.key === saved[0])?.key ?? 'hero') as SortKey
)
const sortAsc = ref(saved[1] ? saved[1] === 'asc' : true)
const clickSort = (k: SortKey) => {
  if (sortKey.value === k) sortAsc.value = !sortAsc.value
  else {
    sortKey.value = k
    sortAsc.value = HEAD_COLS.find((c) => c.key === k)!.asc
  }
}
watch([sortKey, sortAsc], ([k, asc]) => localStorage.setItem(SORT_STORE, `${k}:${asc ? 'asc' : 'desc'}`))

// 英雄名：没连客户端时用腾讯英雄列表兜底（之前显示成 #编号，列也会错位）
const eas = useExtraAssetsStore()
const heroOf = (id: number) => eas.heroListMap[id] as Hero | undefined
/** 常用叫法（安妮、亚索） */
const championName = (id: number) =>
  heroOf(id)?.title || lcs.gameData.champions[id]?.name || `#${id}`
/** 称号（黑暗之女），和名字不同时才显示 */
const championTitle = (id: number) => {
  const t = heroOf(id)?.name || lcs.gameData.champions[id]?.name || ''
  return t && t !== championName(id) ? t : ''
}
const collator = new Intl.Collator('zh-CN')

const rows = computed(() => {
  const list = rank.value?.heroes ?? []
  const kw = keyword.value.trim().toLowerCase()
  const filtered = kw
    ? list.filter((h) => {
        const c = lcs.gameData.champions[h.championId]
        const g = heroOf(h.championId)
        return [c?.name, c?.alias, g?.name, g?.title, g?.alias, ...(g?.keywords?.split(',') ?? [])]
          .filter(Boolean)
          .some((x) => String(x).toLowerCase().includes(kw))
      })
    : list
  const sorted = [...filtered]
  const dir = sortAsc.value ? 1 : -1
  if (sortKey.value === 'win') sorted.sort((a, b) => dir * (a.winRate - b.winRate))
  else if (sortKey.value === 'pick') sorted.sort((a, b) => dir * (a.pickRate - b.pickRate))
  else if (sortKey.value === 'hero')
    sorted.sort((a, b) => dir * collator.compare(championName(a.championId), championName(b.championId)))
  else sorted.sort((a, b) => dir * (a.rank - b.rank))
  return sorted
})

const formatDate = (d: string) =>
  /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d

const tagClass = (t: PatchTag | null) =>
  t ? { 新增: 'tag--new', 增强: 'tag--up', 削弱: 'tag--down', 调整: 'tag--mid' }[t] : 'tag--mid'

const load = async (force = false) => {
  if (loading.value || (rank.value && !force)) return
  loading.value = true
  try {
    rank.value =
      (await ipc.call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')) ??
      rank.value
  } catch {
    // 保留旧数据
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
  void loadPatchNotes()
})
</script>

<style scoped>
.th {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.th:hover,
.th.is-on {
  color: var(--la-gold-1, #e9cf7f);
}
.th__arrow {
  font-size: 10px;
  opacity: 0.7;
}
.rank {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 24px;
}

.rank__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.spacer {
  flex: 1;
}

.small {
  font-size: 12px;
}

.dim {
  color: var(--la-dim);
}

.link {
  border: 0;
  background: transparent;
  color: var(--la-gold-2);
  font-size: 12px;
  cursor: pointer;
}

.link:disabled {
  opacity: 0.5;
}

.rank__search {
  flex: 0 1 220px;
  min-width: 120px;
}

.nowrap {
  flex-shrink: 0;
  white-space: nowrap;
}




.empty {
  padding: 24px;
  text-align: center;
  color: var(--la-dim);
}

.table {
  padding: 6px 8px;
}

.row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) 90px 90px 80px;
  column-gap: 8px;
  box-sizing: border-box;
  min-height: 40px;
  line-height: 1.3;
  white-space: nowrap;
  align-items: center;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s;
}

.row:not(.row--head):hover {
  background: rgba(255, 255, 255, 0.05);
}

.row--head {
  cursor: default;
  font-size: 12px;
  color: var(--la-dim);
  border-bottom: 1px solid var(--la-line);
  border-radius: 0;
}

.rank__no {
  font-weight: 800;
  color: var(--la-dim);
}

.rank__no.top {
  color: var(--la-gold-2);
}

.hero {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hero__icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.hero__icon--img {
  border-radius: 50%;
  object-fit: cover;
}

.hero__name {
  font-weight: 700;
  flex-shrink: 0;
}

.hero__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--la-dim);
  font-size: 12px;
}

.row > span:nth-child(n + 3) {
  text-align: right;
}

.row--head > :nth-child(n + 3) {
  justify-self: end;
  text-align: right;
}

.num {
  font-variant-numeric: tabular-nums;
}

.good {
  color: var(--la-teal);
}

.bad {
  color: var(--la-red);
}

.tag {
  padding: 1px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.tag--new {
  background: rgba(106, 140, 255, 0.18);
  color: #9fb4ff;
}

.tag--up {
  background: rgba(60, 200, 160, 0.16);
  color: var(--la-teal);
}

.tag--down {
  background: rgba(230, 90, 90, 0.16);
  color: var(--la-red);
}

.tag--mid {
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
}
</style>
