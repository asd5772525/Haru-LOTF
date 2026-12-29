<template>
  <span
    v-if="card.label"
    class="tempo-badge"
    :class="{ 'is-guess': card.source === 'level' }"
    :title="
      card.source === 'level'
        ? `${card.label}（由成型等级推断，作者没有写明节奏）`
        : `节奏：${card.label}（摘自阵容作者的 D 牌说明）`
    "
  >
    {{ card.label }}<span v-if="card.source === 'level'" class="la-meta">*</span>
  </span>
</template>

<script setup lang="ts">
import { tempoCard } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'
import { computed } from 'vue'

const props = defineProps<{ lineup: TftLineup }>()
const card = computed(() => tempoCard(props.lineup))
</script>

<style scoped>
.tempo-badge {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 18px;
  color: #ecd8a8;
  border: 1px solid rgba(233, 207, 127, 0.55);
  background: rgba(200, 170, 110, 0.08);
  white-space: nowrap;
}
.tempo-badge.is-guess {
  border-style: dashed;
  color: #e6dcc0;
}
</style>
