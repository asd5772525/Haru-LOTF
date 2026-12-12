<template>
  <div>
    <div class="mb-1 text-xs font-semibold text-[#e9cf7f]">
      转型路线
      <span class="la-meta font-normal">（与本阵容共用 ≥ {{ minShared }} 个英雄）</span>
    </div>
    <div v-if="!routes.length" class="la-meta text-xs">
      没有共用 {{ minShared }} 个以上英雄的阵容
    </div>
    <div class="flex flex-col gap-1">
      <div
        v-for="r in routes.slice(0, limit)"
        :key="r.lineup.id"
        class="route-row"
        :class="{ 'is-clickable': clickable }"
        @click="clickable && emit('select', r.lineup)"
      >
        <span class="route-row__q">{{ r.lineup.quality || '-' }}</span>
        <span class="min-w-0 flex-1 truncate text-xs font-semibold" :title="r.lineup.name">{{
          r.lineup.name
        }}</span>
        <span class="la-meta shrink-0 text-[11px]">共用 {{ r.shared.length }}</span>
        <div class="flex shrink-0 gap-0.5">
          <TftChampionAvatar
            v-for="id in r.shared"
            :key="id"
            :champion="chessById.get(id)"
            :fallback="id"
            :size="22"
            hide-cost
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { transitionRoutes } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'
import { computed } from 'vue'

import TftChampionAvatar from './TftChampionAvatar.vue'
import { useTftData } from './use-tft-data'

const props = withDefaults(
  defineProps<{ lineup: TftLineup; minShared?: number; limit?: number; clickable?: boolean }>(),
  { minShared: 4, limit: 6 }
)
const emit = defineEmits<{ select: [lineup: TftLineup] }>()

const { lineups, chessById } = useTftData()
const routes = computed(() => transitionRoutes(props.lineup, lineups.value, props.minShared))
</script>

<style scoped>
.route-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  transition: background-color 0.15s;
}
.route-row.is-clickable {
  cursor: pointer;
}
.route-row.is-clickable:hover {
  background: rgba(212, 175, 55, 0.12);
}
.route-row__q {
  flex-shrink: 0;
  min-width: 22px;
  text-align: center;
  border-radius: 4px;
  font-size: 10px;
  background: rgba(255, 255, 255, 0.08);
}
</style>
