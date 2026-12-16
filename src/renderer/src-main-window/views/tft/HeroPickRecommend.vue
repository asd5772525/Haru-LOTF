<template>
  <!-- 按英雄选：像大乱斗选人一样点一个英雄，列出带他的阵容（他当主C的排前面），每套可一键复制阵容码 -->
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6 pt-4">
        <div class="la-card p-4">
          <div class="mb-3 flex items-center gap-2">
            <span class="text-sm font-bold text-[var(--la-gold-1)]">选一个英雄</span>
            <span class="la-meta text-xs">点头像看带他的阵容，再点一次取消</span>
            <div class="flex-1" />
            <NInput
              v-model:value="keyword"
              size="small"
              clearable
              placeholder="搜英雄 / 羁绊"
              class="!w-[180px]"
            />
          </div>
          <div v-for="cost in [1, 2, 3, 4, 5]" :key="cost" class="mb-1.5 flex items-start gap-2">
            <span class="la-meta w-9 shrink-0 pt-2 text-xs">{{ cost }} 费</span>
            <div class="flex flex-wrap gap-1">
              <button
                v-for="c in byCost(cost)"
                :key="c.heroId"
                class="pick"
                :class="{ 'is-on': picked === c.heroId, 'is-dim': !!picked && picked !== c.heroId }"
                :title="`${c.name}（${[c.races, c.jobs].filter(Boolean).join(' · ')}）· ${countOf(c.heroId)} 套阵容`"
                @click="picked = picked === c.heroId ? null : c.heroId"
              >
                <TftChampionAvatar :champion="c" :fallback="c.heroId" :size="avatar(36)" />
                <span v-if="countOf(c.heroId)" class="badge">{{ countOf(c.heroId) }}</span>
              </button>
            </div>
          </div>
        </div>

        <div v-if="!picked" class="la-meta py-10 text-center text-sm">
          先点一个想玩的英雄，数字是带他的阵容数
        </div>
        <template v-else>
          <div class="mt-4 flex items-center gap-3">
            <TftChampionAvatar :champion="pickedChess" :fallback="picked" :size="avatar(44)" carry />
            <div class="min-w-0">
              <div class="text-base font-bold text-[#f4ecd6]">{{ pickedChess?.name ?? picked }}</div>
              <div class="la-meta text-xs">
                {{ results.length }} 套阵容带他 · 当主C {{ results.filter((r) => r.carry).length }} 套
              </div>
            </div>
            <div class="flex-1" />
            <NCheckbox v-model:checked="hideStaleLineups" size="small">隐藏版本更新前的</NCheckbox>
            <div v-if="itemStats.items.length" class="flex items-center gap-1 text-xs">
              <span class="la-meta mr-1">常见出装</span>
              <img
                v-for="it in itemStats.items.slice(0, 5)"
                :key="it.key"
                :src="equipByKey.get(it.key)?.image"
                :title="`${equipByKey.get(it.key)?.name ?? it.key} · ${it.count} 套`"
                class="h-6 w-6 rounded"
              />
            </div>
          </div>

          <NEmpty v-if="!results.length" description="阵容库里暂时没有带他的阵容" class="py-8" />
          <TransitionGroup name="la-list" tag="div" class="la-row-list mt-3">
            <div
              v-for="r in results"
              :key="r.lineup.id"
              class="result-row la-row"
              :class="r.mine ? 'q-mine' : qualityClass(r.lineup.quality)"
            >
              <div class="flex items-center gap-2">
                <span v-if="r.mine" class="q-chip q-chip--mine">我的</span>
                <span v-else class="q-chip">{{ r.lineup.quality || '-' }}</span>
                <span class="lineup-name min-w-0 flex-1 truncate" :title="r.lineup.name">{{
                  r.lineup.name
                }}</span>
                <span v-if="r.carry" class="carry-tag">主C</span>
                <TempoBadge :lineup="r.lineup" />
                <template v-if="r.mine">
                  <button
                    v-if="r.mine.images.length"
                    v-tip="'全屏看阵容图（← → 翻页，Esc 关闭）'"
                    class="thumb-btn"
                    @click="openSlides(r.mine)"
                  >
                    <img :src="r.mine.images[0]" alt="" />
                    <span>▶ {{ r.mine.images.length }}</span>
                  </button>
                  <CopyButton :action="() => copyMineCode(r.mine!.code)" />
                  <OverlayButton
                    :title="r.mine.name"
                    :hero-ids="r.mine.heroIds"
                    :images="r.mine.images"
                    :code="r.mine.code"
                  />
                </template>
                <template v-else>
                  <CopyButton :action="() => copyQuiet(r.lineup.heroes.map((h) => h.heroId))" />
                  <OverlayButton :lineup="r.lineup" />
                </template>
                <NButton v-if="!r.mine" size="tiny" quaternary @click="toggleExpand(r.lineup.id)">
                  {{ expanded.has(r.lineup.id) ? '收起' : '详情' }}
                </NButton>
              </div>
              <div class="mt-2 flex flex-wrap items-end gap-1.5">
                <div v-for="h in uniqueHeroes(r.lineup)" :key="h.heroId" class="flex flex-col items-center">
                  <TftChampionAvatar
                    :champion="chessById.get(h.heroId)"
                    :fallback="h.heroId"
                    :size="avatar(32)"
                    :carry="carryOf(r.lineup).has(h.heroId)"
                    :class="{ 'is-target': h.heroId === picked }"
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
              <LineupSourceLine
                class="mt-1.5"
                :author="r.mine ? r.mine.author || (r.mine.articleKey ? '公众号文章' : '我的阵容') : r.lineup.author"
                :at="r.mine ? (r.mine.publishedAt ?? r.mine.createdAt) : r.lineup.updatedAt"
                :at-label="r.mine && !r.mine.publishedAt ? '添加于' : ''"
                :check-stale="!r.mine || !!r.mine.publishedAt"
                :url="r.mine?.articleUrl"
                :video-url="r.mine ? null : r.lineup.videoUrl"
              />
              <Transition name="la-expand">
                <LineupDetail v-if="!r.mine && expanded.has(r.lineup.id)" :lineup="r.lineup" class="mt-3" />
              </Transition>
            </div>
          </TransitionGroup>
        </template>
      </div>
    </NScrollbar>
    <ImageSlideshow v-model:show="slidesShow" :images="slides?.images ?? []" :title="slides?.name">
      <template #actions>
        <CopyButton v-if="slides" :action="() => copyMineCode(slides!.code)" />
      </template>
    </ImageSlideshow>
  </div>
</template>

<script setup lang="ts">
import { carryHeroIds } from '@shared/tft/lineup-insights'
import { normalizeCharacterId } from '@shared/tft/team-code'
import {
  type TftLineup,
  heroItemStats,
  qualityRank,
  shopChampions
} from '@shared/tft/tencent-data'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { NButton, NCheckbox, NEmpty, NInput, NScrollbar } from 'naive-ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'

import CopyButton from './CopyButton.vue'
import ImageSlideshow from './ImageSlideshow.vue'
import LineupSourceLine from './LineupSourceLine.vue'
import LineupDetail from './LineupDetail.vue'
import OverlayButton from './OverlayButton.vue'
import TempoBadge from './TempoBadge.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { useDensity } from './use-density'
import { useLineupFreshness } from './use-lineup-freshness'
import { type MyLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

defineOptions({ name: 'HeroPickRecommend' })

const { chess, chessById, lineups, equipByKey, load } = useTftData()
const { copyQuiet } = useTeamCode()
const { avatar } = useDensity()

const PICK_KEY = 'haru-tft-hero-pick-v1'
const picked = ref<string | null>(sessionStorage.getItem(PICK_KEY))
watch(picked, (v) => (v ? sessionStorage.setItem(PICK_KEY, v) : sessionStorage.removeItem(PICK_KEY)))

const keyword = ref('')
const shop = computed(() => shopChampions(chess.value))
const byCost = (cost: number) => {
  const k = keyword.value.trim()
  return shop.value.filter(
    (c) =>
      c.cost === cost &&
      (!k || c.name.includes(k) || c.title?.includes(k) || c.races.includes(k) || c.jobs.includes(k))
  )
}

// 我的阵容（公众号导入 / 手动添加）也参与按英雄选
const mine = useMyLineups()
void mine.ensureLoaded()
// 我的阵容存的是客户端 character_id，和腾讯数据的英雄 ID 写法可能不同：统一成腾讯的
const looseHeroId = computed(
  () => new Map(chess.value.map((c) => [normalizeCharacterId(c.heroId), c.heroId] as const))
)
const toDataHeroId = (id: string) => looseHeroId.value.get(normalizeCharacterId(id)) ?? id
const mineAsLineups = computed(() =>
  mine.list.value
    .filter((m) => m.heroIds.length)
    .map((m) => ({
      mine: m,
      lineup: {
        id: `mine:${m.id}`,
        name: m.name,
        quality: '',
        heroes: m.heroIds.map((id) => ({ heroId: toDataHeroId(id), equipment: [], star: 1, location: '' })),
        coreHeroIds: [],
        earlyHeroes: [],
        midHeroes: []
      } as unknown as TftLineup
    }))
)
const { freshness, hideStaleLineups } = useLineupFreshness()

const slides = ref<MyLineup | null>(null)
const slidesShow = computed({
  get: () => !!slides.value,
  set: (v: boolean) => {
    if (!v) slides.value = null
  }
})
const openSlides = (m: MyLineup) => (slides.value = m)
const copyMineCode = async (code: string) => {
  try {
    await navigator.clipboard.writeText(code)
    return true
  } catch {
    return false
  }
}

/** 每个英雄出现在几套阵容里（含我的阵容） */
const counts = computed(() => {
  const m = new Map<string, number>()
  for (const l of [...lineups.value, ...mineAsLineups.value.map((x) => x.lineup)]) {
    for (const id of new Set(l.heroes.map((h) => h.heroId))) m.set(id, (m.get(id) ?? 0) + 1)
  }
  return m
})
const countOf = (id: string) => counts.value.get(id) ?? 0

const pickedChess = computed(() => (picked.value ? chessById.value.get(picked.value) : undefined))

// 他当主C的排前面，其次按评级
const results = computed(() => {
  const id = picked.value
  if (!id) return []
  const official = lineups.value
    .filter((l) => l.heroes.some((h) => h.heroId === id))
    .filter((l) => !hideStaleLineups.value || !freshness(l.updatedAt).stale)
    .map((lineup) => ({ lineup, carry: carryHeroIds(lineup).has(id), mine: null as MyLineup | null }))
    .sort(
      (a, b) =>
        Number(b.carry) - Number(a.carry) ||
        qualityRank(a.lineup.quality) - qualityRank(b.lineup.quality)
    )
  const own = mineAsLineups.value
    .filter((x) => x.lineup.heroes.some((h) => h.heroId === id))
    .filter((x) => !hideStaleLineups.value || !x.mine.publishedAt || !freshness(x.mine.publishedAt).stale)
    .map((x) => ({ lineup: x.lineup, carry: false, mine: x.mine as MyLineup | null }))
  // 我的阵容放在最前面
  return [...own, ...official]
})

const itemStats = computed(() =>
  picked.value ? heroItemStats(lineups.value, picked.value) : { carried: 0, items: [] }
)

const uniqueHeroes = (l: TftLineup) => {
  const seen = new Set<string>()
  return l.heroes.filter((h) => !seen.has(h.heroId) && seen.add(h.heroId))
}
const carryOf = (l: TftLineup) => carryHeroIds(l)
const qualityClass = (q: string) =>
  q.startsWith('SS') ? 'q-ss' : q === 'S' ? 'q-s' : q === 'A' ? 'q-a' : 'q-other'

const expanded = reactive(new Set<string>())
const toggleExpand = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))

onMounted(() => load())
</script>

<style scoped>
.q-chip--mine {
  color: #1a1408;
  background: linear-gradient(180deg, #e7c45d, #b38a1c);
}
.thumb-btn {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  height: 26px;
  padding: 0;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid rgba(212, 175, 55, 0.35);
  background: #000;
  cursor: zoom-in;
}
.thumb-btn img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.75;
}
.thumb-btn span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 10px;
  color: #fff;
  text-shadow: 0 0 3px #000;
}
.pick {
  position: relative;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  transition:
    opacity 0.15s,
    filter 0.15s,
    transform 0.1s,
    border-color 0.15s,
    box-shadow 0.15s;
}
.pick:hover {
  border-color: var(--la-gold-border);
}
.pick:active {
  transform: scale(0.92);
}
.pick.is-dim {
  opacity: 0.45;
  filter: grayscale(0.5);
}
.pick.is-on {
  border-color: var(--la-gold-2);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.45);
}
.badge {
  position: absolute;
  right: -4px;
  top: -4px;
  min-width: 16px;
  font-size: 10px;
  line-height: 14px;
  padding: 0 3px;
  border-radius: 7px;
  text-align: center;
  color: #1a1408;
  background: var(--la-gold-1);
}
.is-target {
  outline: 2px solid var(--la-gold-1);
  outline-offset: 1px;
  border-radius: 6px;
}
.carry-tag {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
}
.result-row {
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-left: 4px solid var(--q-color, #6b6b70);
  background: rgba(255, 255, 255, 0.02);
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
  color: #1a1405;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.lineup-name {
  font-size: 15px;
  font-weight: 700;
  color: #f4ecd6;
}
/* 评级角标：S 档金色渐变，A 及以下浅铜色 */
.q-a .q-chip,
.q-chip.q-a,
.q-other .q-chip,
.q-chip.q-other {
  background: linear-gradient(180deg, #ddd3b8, #9a8f72);
}
</style>
