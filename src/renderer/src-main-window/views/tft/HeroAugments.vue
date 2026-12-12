<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[980px] p-6">
        <div class="la-meta mb-3 text-xs">
          当前赛季的英雄强化海克斯（来自腾讯资料库）。点你拿到的那个，下面列出带这个英雄的阵容，推荐这个海克斯的排在前面。
        </div>
        <NEmpty
          v-if="!list.length && !isLoading"
          description="资料库里暂时没有英雄强化海克斯"
          class="py-8"
        />
        <div class="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2">
          <button
            v-for="a in list"
            :key="a.hex.key"
            class="la-card la-card--hover aug"
            :class="{ 'is-on': selected === a.hex.key }"
            @click="selected = selected === a.hex.key ? null : a.hex.key"
          >
            <TftChampionAvatar :champion="findChess(a.heroId)" :fallback="a.heroId" :size="40" />
            <div class="min-w-0 flex-1 text-left">
              <div class="truncate text-sm font-bold">{{ a.hex.name }}</div>
              <div class="la-meta truncate text-xs">
                {{ findChess(a.heroId)?.name ?? a.heroId }}
              </div>
            </div>
          </button>
        </div>

        <Transition name="la-fade" mode="out-in">
          <div v-if="current" :key="current.hex.key" class="mt-5">
            <div class="la-card mb-3 p-3 text-xs leading-relaxed">
              <span class="font-bold text-[var(--la-gold-1)]">{{ current.hex.name }}</span>
              ：{{ current.hex.description }}
            </div>
            <NEmpty v-if="!related.length" description="没有包含这个英雄的阵容" class="py-6">
              <template #extra>
                <NButton size="small" secondary @click="copyTeamCode([current.heroId])"
                  >只复制这个英雄的阵容码</NButton
                >
              </template>
            </NEmpty>
            <div class="flex flex-col gap-2">
              <div v-for="r in related" :key="r.key" class="la-card la-card--hover p-3">
                <div class="flex items-center gap-2">
                  <span v-if="r.recommended" class="rec-tag">推荐此海克斯</span>
                  <span class="src-tag">{{ r.mine ? '我的' : r.lineup?.quality || '腾讯' }}</span>
                  <span class="flex-1 truncate font-bold" :title="r.name">{{ r.name }}</span>
                  <NButton size="tiny" type="primary" secondary @click="copy(r)"
                    >复制阵容码</NButton
                  >
                  <NButton v-if="r.lineup" size="tiny" quaternary @click="toggle(r.key)">
                    {{ expanded.has(r.key) ? '收起' : '详情' }}
                  </NButton>
                </div>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  <TftChampionAvatar
                    v-for="id in r.heroIds"
                    :key="id"
                    :champion="findChess(id)"
                    :fallback="id"
                    :size="30"
                  />
                </div>
                <Transition name="la-expand">
                  <LineupDetail
                    v-if="r.lineup && expanded.has(r.key)"
                    :lineup="r.lineup"
                    class="mt-3"
                  />
                </Transition>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { normalizeCharacterId } from '@shared/tft/team-code'
import { type TftLineup, heroAugments, qualityRank } from '@shared/tft/tencent-data'
import { NButton, NEmpty, NScrollbar, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import LineupDetail from './LineupDetail.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const message = useMessage()
const { chess, hexes, lineups, isLoading, load } = useTftData()
const { copyTeamCode, ensureTeamPlanner } = useTeamCode()
const { list: mine, ensureLoaded, markUsed } = useMyLineups()

const looseChess = computed(
  () => new Map(chess.value.map((c) => [normalizeCharacterId(c.heroId), c]))
)
const findChess = (id: string) => looseChess.value.get(normalizeCharacterId(id))

const list = computed(() =>
  heroAugments(hexes.value).sort(
    (a, b) => (findChess(a.heroId)?.cost ?? 9) - (findChess(b.heroId)?.cost ?? 9)
  )
)
const selected = ref<string | null>(null)
const current = computed(() => list.value.find((a) => a.hex.key === selected.value) ?? null)

interface Row {
  key: string
  name: string
  heroIds: string[]
  recommended: boolean
  lineup?: TftLineup
  mine?: MyLineup
}

const related = computed<Row[]>(() => {
  const a = current.value
  if (!a) return []
  const target = normalizeCharacterId(a.heroId)
  const has = (ids: string[]) => ids.some((id) => normalizeCharacterId(id) === target)
  const rows: Row[] = []
  for (const m of mine.value) {
    if (has(m.heroIds))
      rows.push({ key: `m${m.id}`, name: m.name, heroIds: m.heroIds, recommended: false, mine: m })
  }
  const tencent = lineups.value
    .filter((l) => has(l.heroes.map((h) => h.heroId)) || l.hexRecommend.includes(a.hex.key))
    .map((l) => ({
      key: `t${l.id}`,
      name: l.name,
      heroIds: [...new Set(l.heroes.map((h) => h.heroId))],
      recommended: l.hexRecommend.includes(a.hex.key) || l.hexReplace.includes(a.hex.key),
      lineup: l
    }))
    .sort(
      (x, y) =>
        Number(y.recommended) - Number(x.recommended) ||
        qualityRank(x.lineup.quality) - qualityRank(y.lineup.quality)
    )
  return [...rows, ...tencent]
})

const expanded = reactive(new Set<string>())
const toggle = (k: string) => (expanded.has(k) ? expanded.delete(k) : expanded.add(k))

const copy = async (r: Row) => {
  if (r.mine) {
    await navigator.clipboard.writeText(r.mine.code)
    message.success('阵容码已复制')
    await markUsed(r.mine)
  } else if (r.lineup) {
    await copyTeamCode(r.lineup.heroes.map((h) => h.heroId))
  }
}

onMounted(async () => {
  load()
  await ensureLoaded()
  ensureTeamPlanner()
})
</script>

<style scoped>
.aug {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
}
.aug.is-on {
  border-color: var(--la-gold-2);
  box-shadow:
    0 0 0 1px var(--la-gold-2),
    0 0 16px rgba(212, 175, 55, 0.25);
}
.src-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.08);
}
.rec-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, #d4af37);
}
</style>
