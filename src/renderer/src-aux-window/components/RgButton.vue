<template>
  <!-- 1.6.85：大厅助手按钮：两头斜切的海克斯按钮，颜色跟城邦 -->
  <button
    type="button"
    class="rgb"
    :class="[`k-${kind}`, { busy: loading, art: !!art }]"
    :style="art"
    :disabled="loading"
  >
    <span class="rgb__t"><slot /></span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useAuxRegion } from '../composables/region-skin'

const props = withDefaults(
  defineProps<{ kind?: 'primary' | 'ghost' | 'warn'; loading?: boolean }>(),
  { kind: 'primary', loading: false }
)
// 1.6.85：城邦有画师按钮（kit/btn-ok|no-normal|hover）就用图，没有就用程序画的切角按钮
const { layers } = useAuxRegion()
const art = computed(() => {
  // 1.6.87：ghost 固定走程序描边版，不和主按钮长一样
  if (props.kind === 'ghost') return undefined
  const kit = layers.value?.kit ?? {}
  const t = props.kind === 'warn' ? 'no' : 'ok'
  const n = kit[`btn-${t}-normal`]
  if (!n) return undefined
  const h = kit[`btn-${t}-hover`] ?? n
  return { '--bn': `url("${n}")`, '--bh': `url("${h}")` }
})
</script>

<style scoped>
.rgb {
  --c: var(--rg-accent);
  position: relative;
  height: 28px;
  min-width: 84px;
  padding: 0 18px;
  border: 0;
  cursor: pointer;
  color: #fff8ea;
  font: inherit;
  font-size: 12.5px;
  letter-spacing: 2px;
  background: linear-gradient(90deg, transparent, var(--c) 18%, var(--c) 82%, transparent);
  clip-path: polygon(
    10px 0,
    calc(100% - 10px) 0,
    100% 50%,
    calc(100% - 10px) 100%,
    10px 100%,
    0 50%
  );
  transition:
    filter 0.15s,
    transform 0.15s;
}
.rgb::before {
  content: '';
  position: absolute;
  inset: 1px;
  clip-path: inherit;
  background: linear-gradient(180deg, rgba(10, 12, 18, 0.55), rgba(10, 12, 18, 0.85));
}
.rgb__t {
  position: relative;
  white-space: nowrap;
  text-shadow: 0 1px 3px #000;
}
.rgb:hover:not(:disabled) {
  filter: brightness(1.25);
}
.rgb:active:not(:disabled) {
  transform: translateY(1px);
}
.rgb:disabled {
  cursor: default;
  opacity: 0.6;
}
.k-primary::before {
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--c) 45%, #0a0c12),
    color-mix(in srgb, var(--c) 20%, #05060a)
  );
}
.k-warn {
  --c: var(--la-red, #e5484d);
}
.rgb.art {
  height: 30px;
  min-width: 96px;
  padding: 0 22px;
  clip-path: none;
  background: none;
  border: solid transparent;
  border-width: 0 20px;
  border-image: var(--bn) 0 40 fill / 0 20px stretch;
}
.rgb.art::before {
  content: none;
}
.rgb.art:hover:not(:disabled) {
  filter: none;
  border-image-source: var(--bh);
}
.rgb.art:active:not(:disabled) {
  filter: brightness(0.8);
}
.busy .rgb__t {
  opacity: 0.6;
}
</style>
