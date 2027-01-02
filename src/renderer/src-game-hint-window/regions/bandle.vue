<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 冒险', '阵亡 · 打盹']
const DECOR: HintDecor[] = [
  { a: '05', cls: 'mush' },
  { a: '09', cls: 'leaf' }
]
</script>

<style>
/* ===== 班德尔城：蘑菇屋 — 大圆角木框、暖色、蘑菇探头、叶片角、橡果槽 ===== */
.r-bandle {
  --a: #ffcf4a;
  --a2: #ff7a59;
  --ink: #fff8e6;
  --slotr: 9px;
  --frame: linear-gradient(180deg, #c98a3e, #7a4a1e);
}
.r-bandle::before,
.r-bandle::after,
.r-bandle > .bg {
  border-radius: 22px;
}
.r-bandle::after {
  background:
    radial-gradient(80% 60% at 50% 0, rgba(124, 194, 232, 0.35), transparent),
    linear-gradient(170deg, #2f4a2a, #16220f);
}
.r-bandle .mush {
  /* 1.6.102：原来 74px 压住威胁行和右下地名，缩小并垫到文字底下 */
  right: -6px;
  bottom: -4px;
  width: 50px;
  opacity: 0.8;
  z-index: 2;
}
.r-bandle .leaf {
  left: -6px;
  top: -6px;
  width: 60px;
  opacity: 0.8;
  z-index: 3;
}
.r-bandle .body {
  right: 34px;
}
.r-bandle .ft {
  right: 52px;
}
.r-bandle .crest {
  top: 30px;
}
.r-bandle .hd .t {
  color: #ffe7a0;
  letter-spacing: 0.08em;
  font-size: 16px;
}
.r-bandle .tab {
  border-radius: 9px;
  background: rgba(255, 207, 74, 0.1);
}
.r-bandle .s {
  border-radius: 9px;
}
.r-bandle .ft {
  right: 70px;
}
</style>
<style src="../hint-tail.css"></style>
