<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 狩猎', '阵亡 · 回暖']
const DECOR: HintDecor[] = [{ a: '05', cls: 'crystal' }, { cls: 'frost' }]
</script>

<style>
/* ===== 弗雷尔卓德：冰晶 — 碎冰切角、霜边、冰晶破框、六角冰格 ===== */
.r-freljord {
  --a: #5ee0ff;
  --a2: #e7d3a8;
  --ink: #eef6fb;
  --shape: polygon(
    26px 0,
    100% 0,
    100% 12px,
    100% calc(100% - 26px),
    calc(100% - 12px) 100%,
    0 100%,
    0 calc(100% - 12px),
    0 26px
  );
  --slot: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
  --frame: linear-gradient(135deg, #bff4ff, #5ee0ff 40%, #2a6a8a);
}
.r-freljord::after {
  background: linear-gradient(160deg, rgba(40, 90, 130, 0.95), #06121c);
}
.r-freljord .frost {
  position: absolute;
  inset: 1.5px;
  z-index: 2;
  clip-path: var(--shape);
  background:
    radial-gradient(60% 40% at 50% 0, rgba(255, 255, 255, 0.18), transparent),
    repeating-linear-gradient(60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px),
    repeating-linear-gradient(-60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px);
  box-shadow: inset 0 0 18px rgba(190, 240, 255, 0.35);
}
.r-freljord .crystal {
  left: -14px;
  top: -20px;
  width: 84px;
  opacity: 0.85;
  z-index: 3;
}
.r-freljord .crest {
  top: 40px;
}
.r-freljord .s {
  width: 28px;
  flex-basis: 28px;
}
.r-freljord .tab {
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%);
}
</style>
<style src="../hint-tail.css"></style>
