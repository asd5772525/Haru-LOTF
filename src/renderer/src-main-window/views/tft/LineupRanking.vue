<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto p-6" :class="wide ? 'max-w-[1560px]' : 'max-w-[980px]'">
        <div :class="wide ? 'grid grid-cols-[minmax(0,1fr)_440px] items-start gap-5' : ''">
          <div class="min-w-0">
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
              <NCheckbox v-model:checked="onlyFavorites"
                >只看收藏（{{ snapshots.size }}）</NCheckbox
              >
              <NButton size="small" secondary :loading="isLoading" @click="load(true)"
                >刷新</NButton
              >
              <label class="flex items-center gap-1 text-xs">
                <NSwitch
                  size="small"
                  :value="gameflowStore.settings.autoAcceptEnabled"
                  @update:value="(val: boolean) => gameflow.setAutoAcceptEnabled(val)"
                />
                自动接受对局
              </label>
              <span class="la-meta text-xs">
                数据：腾讯官方阵容库
                <template v-if="meta">· {{ meta.season }} · 版本 {{ meta.version }}</template>
                <template v-if="savedAt">
                  · 获取于 {{ new Date(savedAt).toLocaleString() }}</template
                >
              </span>
            </div>

            <NAlert v-if="error && !lineups.length" type="warning" class="mb-3" :show-icon="false">
              阵容数据获取失败，也没有本地缓存：{{ error }}
            </NAlert>
            <NAlert v-else-if="error" type="warning" class="mb-3" :show-icon="false">
              腾讯阵容库暂时连不上，正在显示{{ fromCache ? '本地缓存' : '上次获取' }}的数据<template
                v-if="savedAt"
                >（{{ cacheAge }}）</template
              >，可能不是最新。原因：{{ error }}
            </NAlert>
            <div
              v-if="seen?.droppedNames.length || seen?.newNames.length"
              class="mb-3 text-xs opacity-70"
            >
              版本 {{ seen?.version }} 变化：新上榜 {{ seen?.newNames.length ?? 0 }} 套<template
                v-if="seen?.droppedNames.length"
                >，下榜：{{ seen?.droppedNames.join('、') }}</template
              >
            </div>
            <NAlert v-if="!lcs.isConnected" type="info" class="mb-3" :show-icon="false">
              连接客户端后可一键复制阵容码，在云顶「阵容规划器」里粘贴后，商店会高亮提醒拿这些英雄。
            </NAlert>

            <div
              v-if="heroFilter && heroStats"
              class="mb-3 flex flex-wrap items-center gap-2 rounded-md bg-black/5 p-2 text-xs dark:bg-white/8"
            >
              <TftChampionAvatar :champion="chessById.get(heroFilter)" :size="32" />
              <span>
                {{ chessById.get(heroFilter)?.name }} 出现在
                {{ filtered.length }} 个推荐阵容里<template v-if="heroStats.carried"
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
              v-else-if="!filtered.length && !(onlyFavorites && droppedFavorites.length)"
              :description="
                onlyFavorites ? '还没有收藏的阵容，点阵容名前的 ☆ 收藏' : '没有匹配的阵容'
              "
              class="py-10"
            />

            <div
              v-if="onlyFavorites && droppedFavorites.length"
              class="mb-3 rounded-md border border-dashed border-white/15 p-3"
            >
              <div class="la-meta mb-2 text-xs">
                以下收藏已不在当前排行（可能是版本更新下榜），仍可复制阵容码
              </div>
              <div v-for="f in droppedFavorites" :key="f.name" class="flex items-center gap-2 py-1">
                <span class="flex-1 truncate text-sm" :title="f.name">{{ f.name }}</span>
                <div class="flex gap-1">
                  <TftChampionAvatar
                    v-for="id in f.heroIds"
                    :key="id"
                    :champion="chessById.get(id)"
                    :fallback="id"
                    :size="24"
                  />
                </div>
                <NButton size="tiny" type="primary" secondary @click="copyTeamCode(f.heroIds)">
                  复制阵容码
                </NButton>
                <NButton size="tiny" quaternary @click="removeSnapshot(f.name)">移除</NButton>
              </div>
            </div>

            <div class="la-row-list">
              <div
                v-for="(l, index) in filtered"
                :key="l.id"
                :ref="(el) => setRowRef(l.id, el)"
                class="lineup-row la-row"
                :class="[
                  qualityBarClass(l.quality),
                  { 'is-selected': wide && selected?.id === l.id }
                ]"
                @click="select(l)"
              >
                <div class="flex items-center gap-2">
                  <span class="la-meta w-6 text-right text-xs">{{ index + 1 }}</span>
                  <button
                    class="fav-btn cursor-pointer text-base leading-none"
                    :class="isFavorite(l) ? 'text-yellow-500' : 'opacity-40 hover:opacity-80'"
                    :title="isFavorite(l) ? '取消收藏' : '收藏这个阵容'"
                    @click.stop="toggleFavorite(l)"
                  >
                    {{ isFavorite(l) ? '★' : '☆' }}
                  </button>
                  <span class="q-chip" :class="qualityBarClass(l.quality)">{{
                    l.quality || '-'
                  }}</span>
                  <span class="lineup-name min-w-0 flex-1 truncate" :title="l.name">
                    {{ l.name }}
                    <span v-if="isNewLineup(l)" class="new-badge">新上榜</span>
                  </span>
                  <TempoBadge :lineup="l" />
                  <span v-if="l.needLevel" class="la-meta shrink-0 text-[11px]"
                    >{{ l.needLevel }} 级成型</span
                  >
                  <CopyButton :action="() => copyQuiet(l.heroes.map((h) => h.heroId))" />
                  <OverlayButton :lineup="l" />
                  <NButton v-if="!wide" size="tiny" quaternary @click.stop="toggle(l.id)">
                    {{ expanded.has(l.id) ? '收起' : '详情' }}
                  </NButton>
                </div>
                <div class="mt-2 flex flex-wrap items-end gap-2 pl-8">
                  <div
                    v-for="h in l.heroes"
                    :key="h.heroId + h.location"
                    class="flex flex-col items-center"
                  >
                    <TftChampionAvatar
                      :champion="chessById.get(h.heroId)"
                      :fallback="h.heroId"
                      :size="avatar(42)"
                      :star="l.coreHeroIds.includes(h.heroId) ? 3 : undefined"
                      :carry="carryOf(l).has(h.heroId)"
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
                <Transition name="la-expand">
                  <LineupDetail
                    v-if="!wide && expanded.has(l.id)"
                    :lineup="l"
                    class="mt-3 pl-8"
                    routes-clickable
                    @click.stop
                    @select="(x) => jumpTo(x)"
                  />
                </Transition>
              </div>
            </div>
          </div>

          <!-- 宽屏右侧详情栏 -->
          <aside v-if="wide" class="side-panel">
            <template v-if="selected">
              <div class="flex items-center gap-2">
                <span class="q-chip" :class="qualityBarClass(selected.quality)">{{
                  selected.quality || '-'
                }}</span>
                <span class="lineup-name min-w-0 flex-1 truncate" :title="selected.name">{{
                  selected.name
                }}</span>
              </div>
              <div class="la-meta mt-1 text-xs">
                <template v-if="selected.needLevel">{{ selected.needLevel }} 级成型 · </template
                >作者 {{ selected.author || '-' }} · 更新 {{ selected.updatedAt }}
              </div>
              <div class="mt-2 flex flex-wrap gap-2">
                <CopyButton :action="() => copyQuiet(selected!.heroes.map((h) => h.heroId))" />
                <OverlayButton :lineup="selected" />
              </div>

              <div class="side-title">羁绊</div>
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="t in selectedTraits"
                  :key="t.id"
                  class="trait-chip"
                  :class="{ 'is-on': t.active > 0 }"
                  :title="t.next ? `下一档需要 ${t.next} 个` : '已满档'"
                >
                  <img v-if="t.image" :src="t.image" loading="lazy" />
                  {{ t.count }} {{ t.name }}
                </span>
              </div>

              <div class="side-title">装备</div>
              <div class="flex flex-col gap-1">
                <div
                  v-for="h in selected.heroes.filter((x) => x.equipment.length)"
                  :key="h.heroId + h.location"
                  class="flex items-center gap-2"
                >
                  <TftChampionAvatar
                    :champion="chessById.get(h.heroId)"
                    :fallback="h.heroId"
                    :size="28"
                    :carry="carryOf(selected).has(h.heroId)"
                  />
                  <span class="w-16 truncate text-xs">{{
                    chessById.get(h.heroId)?.name ?? h.heroId
                  }}</span>
                  <div class="flex min-w-0 flex-wrap gap-1">
                    <span v-for="(e, i) in h.equipment" :key="i" class="equip-chip">
                      <img :src="equipByKey.get(e)?.image" loading="lazy" />
                      {{ equipByKey.get(e)?.name ?? e }}
                    </span>
                  </div>
                </div>
              </div>

              <TempoCard :lineup="selected" show-text class="mt-4" />
              <TransitionRoutes
                :lineup="selected"
                class="mt-4"
                clickable
                :limit="8"
                @select="(x) => jumpTo(x)"
              />

              <div class="side-title">阵容图</div>
              <LineupDetail :lineup="selected" hide-tempo hide-routes />
            </template>
            <div v-else class="la-meta py-10 text-center text-sm">点左侧阵容查看详情</div>
          </aside>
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
  NSwitch
} from 'naive-ui'
import { carryHeroIds, lineupTraits } from '@shared/tft/lineup-insights'
import { type TftLineup, heroItemStats, shopChampions } from '@shared/tft/tencent-data'
import { useWindowSize } from '@vueuse/core'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TempoCard from './TempoCard.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import TransitionRoutes from './TransitionRoutes.vue'
import { useDensity } from './use-density'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const {
  lineups,
  chess,
  chessById,
  equipByKey,
  traits,
  meta,
  savedAt,
  isLoading,
  error,
  fromCache,
  load
} = useTftData()
const { copyTeamCode, copyQuiet, lcs } = useTeamCode()
const { avatar } = useDensity()

// 宽屏（窗口 ≥ 1500px）：右侧固定详情栏，点行切换；窄屏保持行内展开
const { width: windowWidth } = useWindowSize()
const wide = computed(() => windowWidth.value >= 1500)
const selectedId = ref<string | null>(null)
const selected = computed(
  () =>
    filtered.value.find((l) => l.id === selectedId.value) ??
    lineups.value.find((l) => l.id === selectedId.value) ??
    filtered.value[0] ??
    null
)
const select = (l: TftLineup) => {
  if (wide.value) selectedId.value = l.id
}
const rowRefs = new Map<string, Element>()
const setRowRef = (id: string, el: unknown) => {
  if (el instanceof Element) rowRefs.set(id, el)
  else rowRefs.delete(id)
}
/** 转型路线点击：选中并滚到那一行（窄屏展开它的详情） */
const jumpTo = (l: TftLineup) => {
  selectedId.value = l.id
  if (!wide.value) expanded.add(l.id)
  rowRefs.get(l.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const carryCache = new WeakMap<TftLineup, Set<string>>()
const carryOf = (l: TftLineup) => {
  let c = carryCache.get(l)
  if (!c) carryCache.set(l, (c = carryHeroIds(l)))
  return c
}
const selectedTraits = computed(() =>
  selected.value ? lineupTraits(selected.value, chessById.value, traits.value) : []
)
const qualityBarClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q === 'S' ? 'q-s' : q === 'A' ? 'q-a' : 'q-other'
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
// 同时保存英雄快照，阵容下榜后仍能在「只看收藏」里一键复制阵容码
const FAVORITES_KEY = 'tft-lineup-favorites-v1'
const SNAPSHOT_KEY = 'tft-lineup-favorite-snapshots-v1'
interface FavoriteSnapshot {
  name: string
  heroIds: string[]
  quality: string
  savedAt: number
}
const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v ?? fallback
  } catch {
    return fallback
  }
}
const favorites = reactive(
  new Set<string>(
    readJson<unknown[]>(FAVORITES_KEY, []).filter((x) => typeof x === 'string') as string[]
  )
)
const snapshots = reactive(
  new Map<string, FavoriteSnapshot>(
    Object.entries(readJson<Record<string, FavoriteSnapshot>>(SNAPSHOT_KEY, {}))
  )
)
const saveFavorites = () => {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]))
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(Object.fromEntries(snapshots)))
}
const onlyFavorites = ref(false)
const isFavorite = (l: TftLineup) => favorites.has(`id:${l.id}`) || favorites.has(`name:${l.name}`)
const toggleFavorite = (l: TftLineup) => {
  if (isFavorite(l)) {
    favorites.delete(`id:${l.id}`)
    favorites.delete(`name:${l.name}`)
    snapshots.delete(l.name)
  } else {
    favorites.add(`id:${l.id}`)
    favorites.add(`name:${l.name}`)
    snapshots.set(l.name, {
      name: l.name,
      heroIds: l.heroes.map((h) => h.heroId),
      quality: l.quality,
      savedAt: Date.now()
    })
  }
  saveFavorites()
}
const removeSnapshot = (name: string) => {
  snapshots.delete(name)
  favorites.delete(`name:${name}`)
  saveFavorites()
}
// 收藏里已经不在当前排行中的阵容（版本更新下榜等）
const droppedFavorites = computed(() => {
  const names = new Set(lineups.value.map((l) => l.name))
  return [...snapshots.values()].filter((s) => !names.has(s.name))
})
// 旧版本收藏没有快照：在线时自动补上
watch(
  lineups,
  (list) => {
    let changed = false
    for (const l of list) {
      if (isFavorite(l) && !snapshots.has(l.name)) {
        snapshots.set(l.name, {
          name: l.name,
          heroIds: l.heroes.map((h) => h.heroId),
          quality: l.quality,
          savedAt: Date.now()
        })
        changed = true
      }
    }
    if (changed) saveFavorites()
  },
  { immediate: true }
)

const expanded = reactive(new Set<string>())
const toggle = (id: string) => (expanded.has(id) ? expanded.delete(id) : expanded.add(id))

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

// 版本更新后的上榜/下榜变化：按版本记住上一版的阵容名单
const SEEN_KEY = 'tft-lineup-seen-v1'
interface SeenState {
  version: string
  names: string[]
  newNames: string[]
  droppedNames: string[]
}
const seen = ref<SeenState | null>(readJson<SeenState | null>(SEEN_KEY, null))
watch(
  [lineups, meta, fromCache],
  ([list, m, cached]) => {
    if (!list.length || !m?.version || cached) return
    const names = [...new Set(list.map((l) => l.name))]
    const prev = seen.value
    if (prev && prev.version === m.version) {
      if (names.join('|') === prev.names.join('|')) return
      // 同版本内腾讯调整了阵容：并入新增
      const add = names.filter((n) => !prev.names.includes(n))
      seen.value = { ...prev, names, newNames: [...new Set([...prev.newNames, ...add])] }
    } else if (prev) {
      seen.value = {
        version: m.version,
        names,
        newNames: names.filter((n) => !prev.names.includes(n)),
        droppedNames: prev.names.filter((n) => !names.includes(n))
      }
    } else {
      seen.value = { version: m.version, names, newNames: [], droppedNames: [] }
    }
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen.value))
  },
  { immediate: true }
)
const isNewLineup = (l: TftLineup) => !!seen.value?.newNames.includes(l.name)

const cacheAge = computed(() => {
  if (!savedAt.value) return ''
  const min = Math.floor((Date.now() - savedAt.value) / 60000)
  if (min < 60) return `${Math.max(min, 1)} 分钟前`
  if (min < 60 * 24) return `${Math.floor(min / 60)} 小时前`
  return `${Math.floor(min / 60 / 24)} 天前`
})

onMounted(() => load())
</script>

<style scoped>
.fav-btn {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0 2px;
}
/* D1：按评级的左侧色条（SS 金 / S 紫 / A 蓝 / 其他灰），名字更醒目，次要信息更小更淡 */
.lineup-row {
  position: relative;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-left: 4px solid var(--q-color, #6b6b70);
  background: rgba(255, 255, 255, 0.02);
  cursor: default;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.lineup-row:hover {
  background: rgba(255, 255, 255, 0.045);
}
.lineup-row.is-selected {
  background: rgba(212, 175, 55, 0.08);
  border-top-color: rgba(212, 175, 55, 0.35);
  border-right-color: rgba(212, 175, 55, 0.35);
  border-bottom-color: rgba(212, 175, 55, 0.35);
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
  color: #111;
  background: var(--q-color, #6b6b70);
}
.lineup-name {
  font-size: 15px;
  font-weight: 700;
  color: #f4ecd6;
}
.side-panel {
  position: sticky;
  top: 0;
  max-height: calc(100vh - 140px);
  overflow-y: auto;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid rgba(212, 175, 55, 0.25);
  background: rgba(16, 16, 19, 0.92);
}
.side-title {
  margin: 14px 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: #e9cf7f;
}
.trait-chip,
.equip-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px 1px 2px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.trait-chip img,
.equip-chip img {
  width: 16px;
  height: 16px;
  border-radius: 3px;
}
.trait-chip.is-on {
  color: #f3d98b;
  border-color: rgba(212, 175, 55, 0.5);
}
.trait-chip:not(.is-on) {
  color: rgba(236, 230, 214, 0.74);
}
.new-badge {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
  vertical-align: middle;
}
</style>
