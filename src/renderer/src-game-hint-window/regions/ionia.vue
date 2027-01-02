<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 花开', '阵亡 · 冥想']
const DECOR: HintDecor[] = [
  { a: '03', cls: 'blossom' },
  { a: '05', cls: 'lotus' }
]
</script>

<style>
/* ===== 艾欧尼亚：卷轴 — 圆角绢面、墨晕、樱枝探出、莲台托徽 ===== */
.r-ionia {
  --a: #3fd4b4;
  --a2: #f3b6c8;
  --ink: #f4efe6;
  --slotr: 50%;
  --frame: linear-gradient(90deg, #3fd4b4, #f3b6c8);
}
.r-ionia::before,
.r-ionia::after,
.r-ionia > .bg {
  border-radius: 18px 4px 18px 4px;
}
.r-ionia::after {
  background:
    radial-gradient(120% 90% at 0% 100%, rgba(63, 212, 180, 0.25), transparent 60%),
    radial-gradient(80% 80% at 100% 0%, rgba(243, 182, 200, 0.22), transparent 60%),
    linear-gradient(160deg, #1d2346, #0c1a24);
}
.r-ionia .blossom {
  right: -18px;
  top: -22px;
  width: 110px;
  opacity: 0.75;
}
.r-ionia .lotus {
  left: 8px;
  top: 84px;
  width: 80px;
  opacity: 0.85;
  z-index: 3;
}
.r-ionia .crest {
  top: 18px;
}
.r-ionia .hd .t {
  font-weight: 600;
  letter-spacing: 0.3em;
}
.r-ionia .tab {
  border-radius: 9px;
}
.r-ionia .slots {
  position: relative;
}
.r-ionia .slots::before {
  content: '';
  position: absolute;
  left: 0;
  right: 30px;
  top: 50%;
  height: 1px;
  background: linear-gradient(90deg, #f3b6c8, transparent);
}
/* fixes */
.r-ionia .blossom {
  /* 1.6.102：原来盖住右上计数，缩小、往角外推 */
  width: 64px;
  right: -22px;
  top: -24px;
  opacity: 0.45;
}
.r-ionia .hd {
  padding-right: 40px;
}
</style>
<style src="../hint-tail.css"></style>
