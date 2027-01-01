<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 超频', '阵亡 · 重启']
const DECOR: HintDecor[] = [{ a: '05', cls: 'flask' }, { cls: 'hazard' }]
</script>

<style>
/* ===== 祖安：管线 — 锈管贯穿、发光毒液进度、警示条脚、烧瓶 ===== */
.r-zaun {
  --a: #7dff4a;
  --a2: #ff4fb4;
  --ink: #e9f3e2;
  --shape: polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  --slot: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  --frame: linear-gradient(135deg, #7dff4a, #2c4a1e 50%, #6a4a2a);
}
.r-zaun::after {
  background:
    radial-gradient(60% 70% at 15% 70%, rgba(125, 255, 74, 0.2), transparent),
    linear-gradient(160deg, #16281a, #060906);
}
.r-zaun .flask {
  left: 4px;
  top: 70px;
  width: 62px;
  opacity: 0.75;
  z-index: 3;
}
.r-zaun .crest {
  top: 12px;
  left: 16px;
  width: 66px;
  height: 66px;
}
.r-zaun .slots {
  position: relative;
}
/* 1.6.101：导管原来固定在 top:112px，有 A/B/C 标签时正好横穿装备槽；改成贴在装备槽下沿 */
.r-zaun .slots::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6px;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #7dff4a 0 34%, #2a3a22 34%);
  box-shadow:
    0 0 6px rgba(125, 255, 74, 0.5),
    inset 0 0 0 1px #6a4a2a;
  pointer-events: none;
}
.r-zaun .hazard {
  position: absolute;
  z-index: 3;
  left: 1.5px;
  right: 1.5px;
  bottom: 1.5px;
  height: 6px;
  background: repeating-linear-gradient(135deg, #d8ff3a 0 6px, #111 6px 12px);
  opacity: 0.55;
}
.r-zaun .slots {
  margin-bottom: 9px;
}
.r-zaun .ft {
  bottom: 10px;
}
.r-zaun .tab.on {
  color: #061;
}
</style>
<style src="../hint-tail.css"></style>
