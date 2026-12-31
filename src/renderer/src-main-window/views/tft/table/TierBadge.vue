<template>
  <!-- 1.6.81 强度评级徽章（B7 / components 稿）：S 金 / A 紫 / B 蓝六边形，C 及以下灰；纯 SVG，不用位图 -->
  <span class="tb" :class="`tb--${tone}`" :style="{ width: `${size}px`, height: `${size}px` }" :title="`${label} 级`">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <polygon class="tb__fill" points="20,2 36,11 36,29 20,38 4,29 4,11" />
      <polygon class="tb__line" points="20,2 36,11 36,29 20,38 4,29 4,11" />
      <polygon class="tb__inner" points="20,6.5 32,13.5 32,26.5 20,33.5 8,26.5 8,13.5" />
    </svg>
    <b :style="{ fontSize: `${Math.round(size * 0.44)}px` }">{{ label }}</b>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ tier?: string | null; size?: number }>(), {
  tier: '',
  size: 38
})
const label = computed(() => {
  const t = (props.tier ?? '').trim().toUpperCase()
  return t ? (t.startsWith('S') ? 'S' : t.slice(0, 1)) : '-'
})
const tone = computed(() =>
  label.value === 'S' ? 's' : label.value === 'A' ? 'a' : label.value === 'B' ? 'b' : 'c'
)
</script>

<style scoped>
.tb {
  position: relative;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
}
.tb svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.tb__fill {
  fill: var(--tb-bg);
}
.tb__line {
  fill: none;
  stroke: var(--tb-c);
  stroke-width: 2;
}
.tb__inner {
  fill: none;
  stroke: var(--tb-c);
  stroke-width: 0.8;
  opacity: 0.45;
}
.tb b {
  position: relative;
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 700;
  line-height: 1;
  color: var(--tb-t);
}
.tb--s {
  --tb-c: var(--la-gold, #c8aa6e);
  --tb-bg: #2a2212;
  --tb-t: #f0d9a4;
}
.tb--a {
  --tb-c: #9b6bff;
  --tb-bg: #1d1433;
  --tb-t: #d2bdff;
}
.tb--b {
  --tb-c: #3b82f6;
  --tb-bg: #0f1c33;
  --tb-t: #b5d0ff;
}
.tb--c {
  --tb-c: #6b7280;
  --tb-bg: #151a24;
  --tb-t: #b8bcc4;
}
</style>
