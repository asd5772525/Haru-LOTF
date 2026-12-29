<template>
  <!-- 1.6.81 核心羁绊：已激活的前几个羁绊，图标 + 简称（单行省略，全名在悬停） -->
  <div class="ct">
    <span v-for="t in list" :key="t.id" class="ct__i" :title="`${t.count} ${t.name}`">
      <img v-if="t.image" :src="t.image" alt="" loading="lazy" draggable="false" />
      <small>{{ t.name }}</small>
    </span>
  </div>
</template>

<script setup lang="ts">
import { lineupTraits } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'
import { computed } from 'vue'

import { useTftData } from '../use-tft-data'

const props = withDefaults(defineProps<{ lineup: TftLineup; max?: number }>(), { max: 4 })
const { chessById, traits } = useTftData()
const list = computed(() =>
  lineupTraits(props.lineup, chessById.value, traits.value)
    .filter((t) => t.active > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, props.max)
)
</script>

<style scoped>
.ct {
  display: flex;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}
.ct__i {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 36px;
  flex-shrink: 0;
}
.ct__i img {
  width: 22px;
  height: 22px;
  padding: 2px;
  border-radius: 3px;
  background: #111827;
  box-shadow: inset 0 0 0 1px rgba(200, 170, 110, 0.35);
}
.ct__i small {
  max-width: 100%;
  font-size: 11px;
  line-height: 13px;
  color: var(--la-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
