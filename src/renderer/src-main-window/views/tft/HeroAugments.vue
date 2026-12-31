<template>
  <!-- 1.6.46：英雄强化从单独页签收进「阵容」页的一个可折叠板块；点海克斯 → 下面列出带这个英雄的阵容（推荐这个海克斯的排前面） -->
  <section v-if="list.length" class="la-page ha">
    <div class="ha__head" role="button" tabindex="0" :aria-expanded="open" @click="open = !open" @keydown.enter="open = !open">
      <span class="ha__title">英雄强化</span>
      <span class="la-meta ha__sum">
        {{ current ? `已选：${current.hex.name}（${findChess(current.heroId)?.name ?? current.heroId}）` : `${list.length} 个 · 点你拿到的看对应阵容` }}
      </span>
      <span class="flex-1" />
      <button v-if="current" type="button" class="la-meta ha__clear" @click.stop="selected = null">清除</button>
      <span class="la-meta ha__more">{{ open ? '收起' : '展开' }} ›</span>
    </div>
    <div v-if="open" class="ha__chips">
      <button
        v-for="a in list"
        :key="a.hex.key"
        type="button"
        class="ha__chip"
        :class="{ 'is-on': selected === a.hex.key }"
        :title="a.hex.description"
        @click="selected = selected === a.hex.key ? null : a.hex.key"
      >
        <TftChampionAvatar :champion="findChess(a.heroId)" :fallback="a.heroId" :size="20" />
        <span class="truncate">{{ a.hex.name }}</span>
      </button>
    </div>
    <div v-if="open && current" class="ha__result">
      <div class="la-meta mb-2 text-xs leading-relaxed">
        <span class="font-bold text-[var(--la-gold-1)]">{{ current.hex.name }}</span>：{{ current.hex.description }}
      </div>
      <div v-if="!related.length" class="la-meta flex items-center gap-2 text-xs">
        没有包含这个英雄的阵容
        <NButton size="tiny" secondary @click="copyTeamCode([current.heroId])">只复制这个英雄的阵容码</NButton>
      </div>
      <div class="flex flex-col gap-1.5">
        <div v-for="r in related" :key="r.key" class="la-card ha__row">
          <div class="flex items-center gap-2">
            <span v-if="r.recommended" class="rec-tag">推荐此海克斯</span>
            <span class="src-tag">{{ r.mine ? '我的' : r.lineup?.quality || '腾讯' }}</span>
            <span class="flex-1 truncate font-bold" :title="r.name">{{ r.name }}</span>
            <span class="hidden gap-1 md:flex">
              <TftChampionAvatar
                v-for="id in r.heroIds.slice(0, 9)"
                :key="id"
                :champion="findChess(id)"
                :fallback="id"
                :size="22"
              />
            </span>
            <NButton size="tiny" type="primary" secondary @click="copy(r)">复制码</NButton>
            <NButton v-if="r.lineup" size="tiny" secondary @click="toggle(r.key)">
              {{ expanded.has(r.key) ? '收起' : '详情' }}
            </NButton>
          </div>
          <Transition name="la-expand">
            <LineupDetail v-if="r.lineup && expanded.has(r.key)" :lineup="r.lineup" class="mt-2" />
          </Transition>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { normalizeCharacterId } from '@shared/tft/team-code'
import { type TftLineup, heroAugments, qualityRank } from '@shared/tft/tencent-data'
import { useLocalStorage } from '@vueuse/core'
import { NButton, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import LineupDetail from './LineupDetail.vue'
import TftChampionAvatar from './TftChampionAvatar.vue'
import { type MyLineup, useMyLineups } from './use-my-lineups'
import { useTeamCode } from './use-team-code'
import { useTftData } from './use-tft-data'

const message = useMessage()
const { chess, hexes, lineups, load } = useTftData()
const open = useLocalStorage('haru-tft-hero-aug-open', false)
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
.ha {
  /* 1.6.47：和工具条、数据状态同一条左右边线（原来 padding 盖掉了 la-page 的 24px，边框贴满整宽） */
  width: auto;
  margin: 6px var(--la-page-pad) 0;
  border-radius: 8px;
  background: var(--la-card-muted-surface, rgba(255, 255, 255, 0.03));
  border: 1px solid var(--la-hairline, rgba(255, 255, 255, 0.08));
  padding: 4px 10px;
}
.ha__head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  padding: 3px 0;
  cursor: pointer;
}
.ha__title {
  font-weight: 700;
  font-size: 13px;
}
.ha__sum,
.ha__more,
.ha__clear {
  font-size: 12px;
}
.ha__clear {
  border: 0;
  background: transparent;
  cursor: pointer;
}
.ha__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px 0 6px;
  max-height: 96px;
  overflow-y: auto;
}
.ha__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 180px;
  padding: 2px 8px 2px 3px;
  border-radius: 999px;
  border: 1px solid var(--la-hairline, rgba(255, 255, 255, 0.1));
  background: transparent;
  color: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ha__chip:hover {
  border-color: var(--la-gold-border, rgba(200, 170, 110, 0.5));
}
.ha__chip.is-on {
  border-color: var(--la-gold-2, var(--la-gold, #c8aa6e));
  background: var(--la-gold-soft, rgba(200, 170, 110, 0.14));
}
.ha__result {
  padding: 4px 0 8px;
  max-height: 320px;
  overflow-y: auto;
}
.ha__row {
  padding: 6px 8px;
}
.src-tag {

  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
}
.rec-tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, var(--la-gold, #c8aa6e));
}
</style>
