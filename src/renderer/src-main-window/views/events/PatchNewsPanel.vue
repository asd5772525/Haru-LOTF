<template>
  <!-- 版本资讯：海克斯大乱斗 | 云顶之弈 分开看（腾讯国服官网版本公告） -->
  <div class="pn">
    <div class="pn__top">
      <div v-if="!fixedGame" class="la-segmented">
        <button
          v-for="g in GAMES"
          :key="g.key"
          class="la-segmented__item"
          :class="{ 'is-active': game === g.key }"
          @click="setGame(g.key)"
        >
          {{ g.name }}
        </button>
      </div>
      <div v-if="game === 'aram' && aramPatches.length > 1" class="versions">
        <button
          v-for="(p, i) in aramPatches"
          :key="p.version"
          class="versions__item"
          :class="{ 'is-on': i === aramIndex }"
          @click="aramIndex = i"
        >
          {{ p.version }}<small v-if="i === 0">当前</small>
        </button>
      </div>
      <span v-if="header" class="pn__meta">
        <b>{{ header.version }} 版本</b>
        <span class="dot">·</span>发布于 {{ header.publishedAt.slice(0, 10) }}
        <span class="dot">·</span><a class="link" :href="header.url" target="_blank">原文</a>
        <template v-if="stale"><span class="dot">·</span><span class="warn">网络不通，显示上次获取的内容</span></template>
      </span>
      <span v-else-if="loading" class="pn__meta">正在读取官网公告…</span>
      <div class="flex-1" />
      <button class="link" :disabled="loading" @click="reload(true)">刷新</button>
    </div>

    <div v-if="header && allGroups.length" class="pn__filters">
      <button class="chip" :class="{ 'is-on': !dir }" @click="dir = null">全部 {{ counts.all }}</button>
      <button class="chip chip--buff" :class="{ 'is-on': dir === 'buff' }" @click="toggleDir('buff')">
        只看增强 {{ counts.buff }}
      </button>
      <button class="chip chip--nerf" :class="{ 'is-on': dir === 'nerf' }" @click="toggleDir('nerf')">
        只看削弱 {{ counts.nerf }}
      </button>
      <NInput
        v-model:value="q"
        size="small"
        clearable
        :placeholder="game === 'aram' ? '搜索英雄 / 海克斯 / 装备' : '搜索弈子 / 羁绊 / 强化 / 装备'"
        class="!w-[240px]"
      />
      <div class="flex-1" />
      <button class="link" @click="expandAll = !expandAll">{{ expandAll ? '全部收起' : '全部展开' }}</button>
    </div>

    <!-- 空 / 失败 -->
    <div v-if="!header" class="la-card pn__empty">
      <template v-if="loading">正在读取官网版本公告…</template>
      <EmptyState
        v-else
        kind="loadfailed"
        size="sm"
        :title="`没拿到${game === 'aram' ? '大乱斗' : '云顶之弈'}版本公告`"
        :desc="errorText || undefined"
      >
        <button class="link" @click="reload(true)">重试</button>
      </EmptyState>
    </div>
    <div v-else-if="!allGroups.length" class="la-card pn__empty">
      {{ game === 'aram' ? '这个版本没有海克斯大乱斗相关的调整。' : '这篇公告里没有解析出改动。' }}
      <a class="link" :href="header.url" target="_blank">看原文</a>
    </div>
    <div v-else-if="!groups.length" class="la-card pn__empty">
      没有符合条件的改动。<button class="link" @click="clearFilters">清除筛选</button>
    </div>

    <section v-for="g in groups" :key="g.key" class="la-card pn__group">
      <div class="pn__gtitle">
        {{ g.title }}<span class="badge">{{ groupCount(g) }}</span>
        <span v-if="g.hint" class="dim small">（{{ g.hint }}）</span>
      </div>
      <div v-for="s in g.subgroups" :key="s.key" class="pn__sub">
        <div v-if="s.title" class="pn__stitle">
          {{ s.title }}<span class="dim small">{{ s.entries.length }}</span>
        </div>
        <div
          v-for="e in s.entries"
          :key="e.id"
          class="row"
          :class="{ 'is-open': isOpen(e.id) }"
          role="button"
          tabindex="0"
          @click="toggle(e.id)"
          @keydown.enter="toggle(e.id)"
        >
          <div class="row__line">
            <span class="dchip" :class="`dchip--${e.dir}`">{{ NEWS_DIR_TEXT[e.dir] }}</span>
            <ChampionIcon v-if="e.championId" class="row__icon" round :champion-id="e.championId" />
            <TftChampionAvatar
              v-else-if="e.chessName"
              class="row__icon"
              :champion="chessOf(e.chessName)"
              :fallback="e.chessName"
              :size="22"
            />
            <b v-if="e.name" class="row__name">{{ e.name }}</b>
            <span class="row__sum">{{ e.summary }}</span>
            <span v-if="e.lines.length > 1 || e.note" class="row__more">{{ isOpen(e.id) ? '▾' : `▸ ${e.lines.length}` }}</span>
          </div>
          <div v-if="isOpen(e.id)" class="row__full" @click.stop>
            <p v-if="e.note" class="row__note">{{ e.note }}</p>
            <ul>
              <li v-for="(l, i) in e.lines" :key="i">{{ l }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import {
  NEWS_DIR_TEXT,
  aramHeader,
  dirCounts,
  filterNewsGroups,
  groupAramPatch,
  groupCount,
  groupTftPatch,
  tftHeader
} from '@shared/haru/patch-news'
import { matchPatchChampion } from '@shared/haru/tft-patch'
import { NInput } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { lastWorld } from '@main-window/components/topbar/world'
import { useHaruNews } from '@main-window/composables/useHaruNews'
import TftChampionAvatar from '@main-window/views/tft/TftChampionAvatar.vue'
import { useTftData } from '@main-window/views/tft/use-tft-data'
import { useTftPatch } from '@main-window/views/tft/use-tft-patch'

type Game = 'aram' | 'tft'
// fixedGame：在云顶 / 大乱斗页的「版本改动」抽屉里只看当前游戏（不切换、不改记住的选择）
const props = defineProps<{ fixedGame?: Game }>()
const GAMES = [
  { key: 'aram', name: '海克斯大乱斗' },
  { key: 'tft', name: '云顶之弈' }
] as const

const GAME_KEY = 'haru-news-game-v1'
const route = useRoute()
const queryGame = (): Game | null =>
  route.query.game === 'aram' || route.query.game === 'tft' ? route.query.game : null
// 打开时：链接指定的 > 上次看的 > 当前所在的游戏
const game = ref<Game>(
  props.fixedGame ??
    queryGame() ??
    ((localStorage.getItem(GAME_KEY) as Game | null) === 'tft' ||
    (localStorage.getItem(GAME_KEY) as Game | null) === 'aram'
      ? (localStorage.getItem(GAME_KEY) as Game)
      : lastWorld())
)
const setGame = (g: Game) => {
  game.value = g
  localStorage.setItem(GAME_KEY, g)
}
watch(
  () => route.query.game,
  () => {
    if (props.fixedGame) return
    const g = queryGame()
    if (g) setGame(g)
  }
)

const { patchNotes, patchLoading, loadPatchNotes } = useHaruNews()
const tftPatch = useTftPatch()
const { chess } = useTftData()

const aramPatches = computed(() => patchNotes.value?.patches ?? [])
const aramIndex = ref(0)
watch(aramPatches, () => {
  if (aramIndex.value >= aramPatches.value.length) aramIndex.value = 0
})
const aramCurrent = computed(() => aramPatches.value[aramIndex.value] ?? aramPatches.value[0] ?? null)

const costOf = (name: string) => matchPatchChampion(name, chess.value)?.cost || undefined
const chessOf = (name: string) => matchPatchChampion(name, chess.value) ?? undefined

const header = computed(() =>
  game.value === 'aram' ? aramHeader(aramCurrent.value) : tftHeader(tftPatch.result.value?.patch)
)
const loading = computed(() => (game.value === 'aram' ? patchLoading.value : tftPatch.loading.value))
const stale = computed(() =>
  game.value === 'aram' ? !!patchNotes.value?.stale : !!tftPatch.result.value?.stale
)
const errorText = computed(() =>
  game.value === 'aram' ? patchNotes.value?.error : tftPatch.result.value?.error
)

const allGroups = computed(() =>
  game.value === 'aram'
    ? groupAramPatch(aramCurrent.value)
    : groupTftPatch(tftPatch.result.value?.patch, costOf)
)
const dir = ref<'buff' | 'nerf' | null>(null)
const q = ref('')
const toggleDir = (d: 'buff' | 'nerf') => (dir.value = dir.value === d ? null : d)
const clearFilters = () => {
  dir.value = null
  q.value = ''
}
const counts = computed(() => dirCounts(allGroups.value))
const groups = computed(() => filterNewsGroups(allGroups.value, { dir: dir.value, q: q.value }))

// 默认每条一行，点开看全文
const opened = reactive(new Set<string>())
const expandAll = ref(false)
const isOpen = (id: string) => expandAll.value !== opened.has(id)
const toggle = (id: string) => (opened.has(id) ? opened.delete(id) : opened.add(id))
watch(game, () => {
  opened.clear()
  expandAll.value = false
})

const reload = (force = false) =>
  game.value === 'aram' ? loadPatchNotes(force) : tftPatch.load(force)

onMounted(() => {
  void loadPatchNotes()
})
</script>

<style scoped>
.pn {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 24px;
}
.pn__top,
.pn__filters {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.pn__meta {
  font-size: 13px;
  color: var(--la-dim);
}
.pn__meta b {
  color: var(--la-gold-1);
}
.dot {
  margin: 0 6px;
  opacity: 0.5;
}
.warn {
  color: #e8b15a;
}
.versions {
  display: flex;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--la-line);
}
.versions__item {
  padding: 2px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--la-dim);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.versions__item small {
  margin-left: 3px;
  font-weight: 400;
  font-size: 12px;
}
.versions__item.is-on {
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
}
.link {
  border: 0;
  background: transparent;
  color: var(--la-gold-2);
  font-size: 12px;
  cursor: pointer;
  text-decoration: none;
}
.link:disabled {
  opacity: 0.5;
  cursor: default;
}
.chip {
  padding: 3px 12px;
  border-radius: 999px;
  border: 1px solid var(--la-line);
  background: transparent;
  color: var(--la-dim);
  font-size: 12px;
  cursor: pointer;
}
.chip.is-on {
  border-color: rgba(214, 178, 94, 0.6);
  color: var(--la-gold-1);
  background: rgba(214, 178, 94, 0.1);
}
.chip--buff.is-on {
  border-color: rgba(92, 190, 120, 0.7);
  color: #7fd49a;
  background: rgba(92, 190, 120, 0.12);
}
.chip--nerf.is-on {
  border-color: rgba(226, 98, 98, 0.7);
  color: #f08a8a;
  background: rgba(226, 98, 98, 0.12);
}
.pn__empty {
  padding: 24px;
  text-align: center;
  color: var(--la-dim);
}
.pn__group {
  padding: 12px 14px;
  border: 1px solid rgba(214, 178, 94, 0.22);
}
.pn__gtitle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 800;
  color: var(--la-gold-1);
}
.badge {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
.pn__sub + .pn__sub {
  margin-top: 8px;
}
.pn__stitle {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 2px 0 4px;
  padding-bottom: 3px;
  border-bottom: 1px solid rgba(214, 178, 94, 0.12);
  font-size: 13px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.8);
}
.small {
  font-size: 12px;
}
.dim {
  color: var(--la-dim);
}
.row {
  padding: 4px 6px;
  border-radius: 6px;
  cursor: pointer;
}
.row:hover {
  background: rgba(255, 255, 255, 0.035);
}
.row.is-open {
  background: rgba(214, 178, 94, 0.05);
}
.row__line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
}
.row__icon {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}
.row__name {
  flex-shrink: 0;
  color: #fff;
  font-weight: 700;
}
.row__sum {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(255, 255, 255, 0.72);
}
.row__more {
  flex-shrink: 0;
  color: var(--la-dim);
  font-size: 12px;
}
.row__full {
  margin: 4px 0 4px 52px;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.85);
  cursor: auto;
}
.row__full ul {
  margin: 0;
  padding-left: 16px;
}
.row__note {
  margin: 0 0 4px;
  color: var(--la-dim);
}
.dchip {
  flex-shrink: 0;
  width: 34px;
  padding: 1px 0;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
}
.dchip--buff {
  background: rgba(92, 190, 120, 0.16);
  color: #7fd49a;
}
.dchip--nerf {
  background: rgba(226, 98, 98, 0.16);
  color: #f08a8a;
}
.dchip--adjust {
  background: rgba(255, 255, 255, 0.07);
  color: rgba(255, 255, 255, 0.6);
}
.dchip--new {
  background: rgba(214, 178, 94, 0.16);
  color: var(--la-gold-2);
}
</style>
