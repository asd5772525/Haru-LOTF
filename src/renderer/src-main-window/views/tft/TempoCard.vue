<template>
  <div class="tempo-card">
    <div class="flex flex-wrap items-center gap-2">
      <span class="tempo-card__title">节奏卡</span>
      <span v-if="card.label" class="tempo-card__label">{{ card.label }}</span>
      <span v-for="t in card.tags" :key="t" class="tempo-card__tag">{{ t }}</span>
      <span v-if="!card.label" class="la-meta text-xs">作者没有写节奏</span>
    </div>
    <div v-if="card.levels.length" class="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
      <template v-for="(l, i) in card.levels" :key="l.stage">
        <span v-if="i" class="la-meta">→</span>
        <span>
          {{ l.stage }}<template v-if="l.level"> {{ l.level }} 级</template
          ><template v-if="l.round">
            <span class="la-meta">({{ l.round }})</span></template
          >
        </span>
      </template>
    </div>
    <div class="la-meta mt-1 text-xs">
      <template v-if="card.source === 'text'">标签摘自阵容作者的「D 牌节奏」说明</template>
      <template v-else-if="card.source === 'level'"
        >「{{ card.label }}」由成型等级推断，作者没有写明节奏</template
      >
    </div>
    <div v-if="showText && card.text" class="mt-1 text-xs leading-relaxed whitespace-pre-wrap">
      {{ card.text }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { tempoCard } from '@shared/tft/lineup-insights'
import type { TftLineup } from '@shared/tft/tencent-data'
import { computed } from 'vue'

const props = defineProps<{ lineup: TftLineup; showText?: boolean }>()
const card = computed(() => tempoCard(props.lineup))
</script>

<style scoped>
.tempo-card {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(200, 170, 110, 0.06);
  border: 1px solid rgba(200, 170, 110, 0.25);
}
.tempo-card__title {
  font-size: 12px;
  font-weight: 600;
  color: #e9cf7f;
}
.tempo-card__label {
  padding: 0 8px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 700;
  color: #1a1408;
  background: linear-gradient(135deg, #f7e3a3, var(--la-gold, #c8aa6e));
}
.tempo-card__tag {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
}
</style>
