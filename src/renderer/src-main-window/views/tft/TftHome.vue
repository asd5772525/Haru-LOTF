<template>
  <NScrollbar class="h-full">
    <div class="tft-home">
      <HaruTip id="tft-home" guide-section="tft">
        点阵容的「设为小窗阵容」：自动复制阵容码并打开置顶小窗。到云顶客户端「阵容规划器」→ 导入（Ctrl+V）粘贴，就会提示该拿的牌。小窗快捷键 Alt+Shift+T。
      </HaruTip>
      <!-- 数据状态 -->
      <div v-if="!lineups.length" class="la-card state">
        <template v-if="isLoading">正在读取腾讯阵容数据…</template>
        <template v-else-if="error">
          阵容数据读取失败：{{ error }}
          <NButton size="small" secondary class="ml-2" @click="load(true)">重试</NButton>
        </template>
        <template v-else>暂无阵容数据</template>
      </div>

      <div v-else class="grid">
        <div class="col-main">
          <!-- 主推阵容 -->
          <section v-if="hero" class="la-card hero">
            <div class="hero__head">
              <div class="min-w-0">
                <div class="eyebrow">
                  {{
                    heroIndex === 0
                      ? '本版本最稳 · 强度第 1'
                      : `你选的阵容 · 强度第 ${heroIndex + 1}`
                  }}
                </div>
                <h1 class="hero__name">{{ hero.name }}</h1>
                <div v-if="heroSummary" class="hero__sub">{{ heroSummary }}</div>
              </div>
              <div class="hero__actions">
                <button class="ghost-btn" @click="toggleFavorite(hero)">
                  {{ isFavorite(hero) ? '★ 已收藏' : '☆ 收藏' }}
                </button>
                <OverlayButton :lineup="hero" />
                <CopyButton
                  :action="
                    () =>
                      copyTeamCode(
                        hero!.heroes.map((h) => h.heroId),
                        { quiet: true }
                      )
                  "
                  label="复制阵容码 → 客户端"
                />
              </div>
            </div>

            <div class="board">
              <div v-for="h in hero.heroes" :key="h.heroId + h.location" class="board__unit">
                <TftChampionAvatar
                  :champion="chessById.get(h.heroId)"
                  :size="58"
                  :star="h.star"
                  :carry="carryOf(hero).has(h.heroId)"
                />
                <span class="board__name">{{ chessById.get(h.heroId)?.name ?? '?' }}</span>
              </div>
            </div>

            <div class="stats">
              <div>
                <b>{{ hero.quality || '—' }}</b>
                <span>强度</span>
              </div>
              <div>
                <b>{{ hero.needLevel ? `${hero.needLevel} 级` : '—' }}</b>
                <span>成型等级</span>
              </div>
              <div>
                <b>{{ hero.heroes.length }}</b>
                <span>人口</span>
              </div>
              <div v-if="tempo.label">
                <b>{{ tempo.label }}</b>
                <span>节奏</span>
              </div>
            </div>

            <div v-if="tempo.levels.length" class="tempo">
              <div v-for="l in tempo.levels" :key="l.stage" class="tempo__step">
                <b
                  >{{ l.stage }}<template v-if="l.level"> · {{ l.level }} 级</template></b
                >
                <span v-if="l.round">{{ l.round }}</span>
              </div>
            </div>
            <div v-else class="tempo tempo--empty">作者没有写节奏，按成型等级运营</div>
          </section>

          <!-- 备选 -->
          <section class="la-card list">
            <div class="section-title">
              其他可走 · 按强度
              <button class="link-btn" @click="goTab('lineups')">
                全部 {{ lineups.length }} 套 →
              </button>
            </div>
            <button
              v-for="(l, i) in others"
              :key="l.id"
              class="row"
              :class="{ 'is-active': l.id === hero?.id }"
              @click="selectedId = l.id"
            >
              <div class="row__name">
                {{ l.name }}
                <small>{{ l.needLevel ? `${l.needLevel} 级成型` : '成型等级未知' }}</small>
              </div>
              <div class="row__units">
                <TftChampionAvatar
                  v-for="h in l.heroes.slice(0, 9)"
                  :key="h.heroId + h.location"
                  :champion="chessById.get(h.heroId)"
                  :size="32"
                  :carry="carryOf(l).has(h.heroId)"
                  hide-cost
                />
              </div>
              <span v-if="isFavorite(l)" class="row__fav">★</span>
              <span class="row__rank">#{{ i + 1 }}</span>
              <span class="q" :class="qualityClass(l.quality)">{{ l.quality || '—' }}</span>
            </button>
          </section>
        </div>

        <div class="col-side">
          <section v-if="hero" class="la-card side">
            <div class="section-title">走不通？转型路线</div>
            <TransitionRoutes
              :lineup="hero"
              :limit="4"
              clickable
              @select="(l) => (selectedId = l.id)"
            />
          </section>

          <section class="la-card side">
            <div class="section-title">
              我的收藏
              <button class="link-btn" @click="goTab('lineups')">管理 →</button>
            </div>
            <div v-if="!favoriteList.length" class="dim">
              在阵容上点「☆ 收藏」，常玩的会出现在这里
            </div>
            <button
              v-for="f in favoriteList"
              :key="f.name"
              class="fav"
              :class="{ 'is-off': !f.lineup }"
              @click="f.lineup ? (selectedId = f.lineup.id) : copyTeamCode(f.heroIds)"
            >
              <span class="truncate">{{ f.name }}</span>
              <em>{{ f.lineup ? f.lineup.quality : '已下榜 · 点击复制阵容码' }}</em>
            </button>
          </section>

          <section class="la-card side">
            <div class="section-title">工具</div>
            <div class="tools">
              <button v-for="t in TOOLS" :key="t.key" class="tool" @click="goTab(t.key, t.query)">
                {{ t.name }}
                <small>{{ t.hint }}</small>
              </button>
            </div>
          </section>

          <div class="data-meta">
            数据：腾讯{{ meta?.version ? ` ${meta.version}` : ''
            }}{{ fromCache ? '（离线缓存）' : '' }}
          </div>
        </div>
      </div>
    </div>
  </NScrollbar>
</template>

<script setup lang="ts">
import HaruTip from '@main-window/components/help/HaruTip.vue'
import { carryHeroIds, tempoCard } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'
import { NButton, NScrollbar } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import CopyButton from './CopyButton.vue'
import OverlayButton from './OverlayButton.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import TransitionRoutes from './TransitionRoutes.vue'
import { useFavorites } from './use-favorites'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'TftHome' })

const { lineups, chessById, meta, isLoading, error, fromCache, load } = useTftData()
const { copyTeamCode } = useTeamCode()
const { snapshots, isFavorite, toggleFavorite } = useFavorites()
const router = useRouter()

onMounted(() => load())

const QUALITY_ORDER = ['SSS', 'SS', 'S+', 'S', 'A+', 'A', 'B+', 'B', 'C']
const qualityRank = (q: string) => {
  const i = QUALITY_ORDER.indexOf(q)
  return i === -1 ? QUALITY_ORDER.length : i
}
/** 按强度排序（同强度保持腾讯原顺序） */
const ranked = computed(() =>
  lineups.value
    .map((l, i) => ({ l, i }))
    .sort((a, b) => qualityRank(a.l.quality) - qualityRank(b.l.quality) || a.i - b.i)
    .map((x) => x.l)
)

const selectedId = ref<string | null>(null)
const hero = computed<TftLineup | null>(
  () => ranked.value.find((l) => l.id === selectedId.value) ?? ranked.value[0] ?? null
)
const heroIndex = computed(() => (hero.value ? ranked.value.indexOf(hero.value) : 0))
const others = computed(() => ranked.value.slice(0, 7))

const heroSummary = computed(() => {
  const text = (hero.value?.earlyInfo || hero.value?.dTimeInfo || '').replace(/\s+/g, ' ').trim()
  return text.length > 60 ? `${text.slice(0, 60)}…` : text
})

const tempo = computed(() =>
  hero.value
    ? tempoCard(hero.value)
    : { label: '', levels: [], tags: [], text: '', source: 'none' as const }
)

const carryCache = new WeakMap<TftLineup, Set<string>>()
const carryOf = (l: TftLineup) => {
  let c = carryCache.get(l)
  if (!c) carryCache.set(l, (c = carryHeroIds(l)))
  return c
}

const qualityClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q.startsWith('S') ? 'q-s' : q.startsWith('A') ? 'q-a' : 'q-other'

const favoriteList = computed(() =>
  [...snapshots.values()]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, 6)
    .map((s) => ({
      name: s.name,
      heroIds: s.heroIds,
      lineup: lineups.value.find((l) => l.name === s.name) ?? null
    }))
)

const TOOLS: { key: string; name: string; hint: string; query?: Record<string, string> }[] = [
  { key: 'combined', name: '按手牌推荐', hint: '手里的棋子 + 装备' },
  { key: 'combined', name: '装备合成', hint: '散件 → 成装', query: { mode: 'items' } },
  { key: 'tools', name: '升级与利息', hint: '概率 · 追三计数' },
  { key: 'mine', name: '我的阵容', hint: '阵容码 · 截图' },
  { key: 'hero-augments', name: '英雄强化', hint: '赛前参考' },
  { key: 'history', name: '云顶战绩', hint: '最近对局' }
]

const goTab = (section: string, query?: Record<string, string>) => {
  void router.replace({ name: 'tft', params: { section }, query })
}
</script>

<style scoped>
.tft-home {
  padding: 18px 22px 24px;
}

.state {
  padding: 28px;
  text-align: center;
  color: var(--la-dim);
}

.grid {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.col-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.col-side {
  width: 340px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 1100px) {
  .grid {
    flex-direction: column;
  }

  .col-side {
    width: 100%;
  }
}

.eyebrow,
.section-title {
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: 700;
  color: var(--la-dim);
}

.section-title {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.link-btn {
  margin-left: auto;
  letter-spacing: 0;
  font-weight: 400;
  color: var(--la-gold-1);
  background: none;
  border: 0;
  cursor: pointer;
  font-size: 12px;
}

.hero {
  padding: 22px 24px;
  background:
    linear-gradient(120deg, rgba(120, 92, 30, 0.35), rgba(18, 18, 21, 0.92) 55%),
    rgba(18, 18, 21, 0.9);
  border-color: rgba(212, 175, 55, 0.35);
}

.hero__head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.hero__name {
  margin: 6px 0 4px;
  font-size: 28px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #fff;
}

.hero__sub {
  color: var(--la-dim);
  font-size: 13px;
}

.hero__actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
}

.ghost-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--la-line);
  background: var(--la-panel-2);
  color: var(--la-color-text-primary);
  cursor: pointer;
  font-size: 13px;
}

.board {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 20px 0 14px;
}

.board__unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 64px;
}

.board__name {
  margin-top: 8px;
  font-size: 11px;
  color: var(--la-dim);
  white-space: nowrap;
}

.stats {
  display: flex;
  gap: 30px;
}

.stats div {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: var(--la-dim);
}

.stats b {
  font-size: 20px;
  color: #fff;
  font-weight: 800;
}

.tempo {
  display: flex;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid rgba(212, 175, 55, 0.18);
}

.tempo--empty {
  font-size: 12px;
  color: var(--la-dim);
}

.tempo__step {
  flex: 1;
  position: relative;
  padding-left: 16px;
}

.tempo__step::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--la-gold-2);
}

.tempo__step b {
  display: block;
  color: var(--la-gold-1);
  font-size: 13px;
}

.tempo__step span {
  font-size: 12px;
  color: var(--la-dim);
}

.list {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--la-panel-2);
  border: 1px solid transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s;
}

.row:hover {
  border-color: var(--la-gold-border);
}

.row.is-active {
  border-color: rgba(212, 175, 55, 0.55);
}

.row__name {
  width: 170px;
  flex-shrink: 0;
  font-weight: 700;
  font-size: 13px;
}

.row__name small {
  display: block;
  font-weight: 400;
  font-size: 12px;
  color: var(--la-dim);
}

.row__units {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1;
}

.row__fav {
  color: var(--la-gold-1);
}

.row__rank {
  font-size: 12px;
  color: var(--la-dim);
}

.q {
  min-width: 30px;
  text-align: center;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 800;
}

.q-ss {
  background: rgba(212, 175, 55, 0.3);
  color: var(--la-gold-1);
}

.q-s {
  background: rgba(212, 175, 55, 0.16);
  color: var(--la-gold-1);
}

.q-a {
  background: var(--la-teal-bg);
  color: var(--la-teal);
}

.q-other {
  background: var(--la-panel-2);
  color: var(--la-dim);
}

.side {
  padding: 16px 18px;
}

.dim {
  font-size: 12px;
  color: var(--la-dim);
}

.fav {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border: 0;
  border-bottom: 1px solid var(--la-line);
  background: none;
  color: inherit;
  cursor: pointer;
  font-size: 13px;
  text-align: left;
}

.fav:last-child {
  border-bottom: 0;
}

.fav em {
  font-style: normal;
  color: var(--la-dim);
  font-size: 12px;
  flex-shrink: 0;
}

.fav.is-off span {
  color: var(--la-dim);
}

.tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.tool {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--la-panel-2);
  border: 1px solid var(--la-line);
  color: inherit;
  text-align: left;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s;
}

.tool:hover {
  border-color: var(--la-gold-border);
}

.tool small {
  display: block;
  margin-top: 2px;
  font-weight: 400;
  font-size: 12px;
  color: var(--la-dim);
}

.data-meta {
  font-size: 12px;
  color: var(--la-dim);
  text-align: right;
}
</style>
