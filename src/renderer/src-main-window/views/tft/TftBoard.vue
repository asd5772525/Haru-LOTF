<template>
  <!-- 云顶棋盘站位图：4 行 × 7 列，偶数行错开半格 -->
  <div class="tft-board" :style="{ '--cell': `${cell}px` }">
    <div v-for="row in 4" :key="row" class="tft-board__row" :class="{ 'is-offset': row % 2 === 0 }">
      <div v-for="col in 7" :key="col" class="tft-board__slot">
        <div class="tft-board__cell">
          <TftChampionAvatar
            v-if="grid[row - 1][col - 1]"
            :champion="chessById.get(grid[row - 1][col - 1]!.heroId)"
            :fallback="grid[row - 1][col - 1]!.heroId"
            :size="cell - 10"
            :star="grid[row - 1][col - 1]!.star > 1 ? grid[row - 1][col - 1]!.star : undefined"
            :star-row="false"
            hide-cost
            no-patch
            class="tft-board__avatar"
          />
        </div>
        <!-- 星级和装备挪到格子下面（1.6.35：不再叠在头像底部） -->
        <div class="tft-board__under">
          <template v-if="grid[row - 1][col - 1]">
            <img
              v-if="grid[row - 1][col - 1]!.star > 1"
              class="tft-board__stars"
              :src="STAR_IMG[Math.min(3, grid[row - 1][col - 1]!.star)]"
              :alt="`${grid[row - 1][col - 1]!.star} 星`"
              draggable="false"
            />
            <img
              v-for="(e, i) in grid[row - 1][col - 1]!.equipment"
              :key="i"
              :src="equipByKey.get(e)?.image"
              :title="equipByKey.get(e)?.name ?? e"
              loading="lazy"
            />
          </template>
        </div>
      </div>
    </div>
    <div v-if="unplaced.length" class="mt-2 flex flex-wrap gap-1">
      <span class="la-meta mr-1 text-xs">未标站位</span>
      <TftChampionAvatar
        v-for="h in unplaced"
        :key="h.heroId"
        :champion="chessById.get(h.heroId)"
        :fallback="h.heroId"
        :size="28"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import star2 from '@renderer-shared/assets/badges/star2.webp'
import star3 from '@renderer-shared/assets/badges/star3.webp'
import { type TftLineupHero, parseBoardLocation } from '@shared/tft/tencent-data'
import { computed } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const props = withDefaults(defineProps<{ heroes: TftLineupHero[]; cell?: number }>(), {
  cell: 46
})

const { chessById, equipByKey } = useTftData()
const STAR_IMG: Record<number, string> = { 2: star2, 3: star3 }

const layout = computed(() => {
  const grid: (TftLineupHero | null)[][] = Array.from({ length: 4 }, () => Array(7).fill(null))
  const unplaced: TftLineupHero[] = []
  for (const h of props.heroes) {
    const p = parseBoardLocation(h.location)
    if (p && !grid[p.row - 1][p.col - 1]) grid[p.row - 1][p.col - 1] = h
    else unplaced.push(h)
  }
  return { grid, unplaced }
})
const grid = computed(() => layout.value.grid)
const unplaced = computed(() => layout.value.unplaced)
</script>

<style scoped>
.tft-board {
  display: inline-block;
  padding: 10px 12px 10px 10px;
  border-radius: 10px;
  background:
    radial-gradient(120% 100% at 50% 0%, rgba(200, 170, 110, 0.08), transparent 70%),
    rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(200, 170, 110, 0.18);
}
.tft-board__row {
  display: flex;
  gap: 4px;
  margin-bottom: 2px;
}
.tft-board__row.is-offset {
  margin-left: calc(var(--cell) / 2);
}
.tft-board__slot {
  width: var(--cell);
  display: flex;
  flex-direction: column;
  align-items: center;
}
.tft-board__cell {
  position: relative;
  width: var(--cell);
  height: var(--cell);
  display: flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: rgba(255, 255, 255, 0.05);
}
/* 星级只在头像下方显示（头像自己的星级行关掉，避免被六边形裁掉） */
.tft-board__avatar :deep(.tav__pips) {
  display: none;
}
.tft-board__under {
  /* 1.6.81：星条和装备放不下一行时换到两行，不再伸出格子 / 棋盘右边 */
  min-height: 12px;
  width: calc(var(--cell) + 4px);
  margin-top: 1px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 1px;
}
.tft-board__under img {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}
/* 1.6.81 美术包星条（96×32 → 24×8，和装备同一行） */
.tft-board__under img.tft-board__stars {
  width: 24px;
  height: 8px;
  margin-right: 1px;
  border-radius: 0;
}
</style>
