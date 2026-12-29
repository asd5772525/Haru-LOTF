<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 先锋', '阵亡 · 集结']
const DECOR: HintDecor[] = [
  { a: '13', cls: 'trim tl' },
  { a: '13', cls: 'trim br' },
  { cls: 'sash' }
]
</script>

<style>
/* ===== 德玛西亚：白金盾 — 白大理石亮面、金色嵌边角件、蓝色绶带、深字 ===== */
.r-demacia {
  --a: #c99a2e;
  --a2: #2c4f8f;
  --ink: #1d2a44;
  --shape: polygon(
    10px 0,
    calc(100% - 10px) 0,
    100% 10px,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    10px 100%,
    0 calc(100% - 10px),
    0 10px
  );
  --slot: polygon(
    4px 0,
    calc(100% - 4px) 0,
    100% 4px,
    100% calc(100% - 4px),
    calc(100% - 4px) 100%,
    4px 100%,
    0 calc(100% - 4px),
    0 4px
  );
  --frame: linear-gradient(135deg, #f6dd8e, #b98a28 50%, #f6dd8e);
}
.r-demacia::after {
  background:
    radial-gradient(80% 80% at 80% 0, #ffffff, transparent 70%),
    linear-gradient(160deg, #f2efe6, #d4dbe8);
}
.r-demacia > .bg {
  opacity: 0.16;
  mix-blend-mode: multiply;
}
.r-demacia .trim {
  width: 58px;
  opacity: 0.95;
  z-index: 6;
}
.r-demacia .tl {
  left: -4px;
  top: -4px;
}
.r-demacia .br {
  right: -4px;
  bottom: -4px;
  transform: rotate(180deg);
}
.r-demacia .sash {
  position: absolute;
  z-index: 3;
  left: 30px;
  top: 0;
  width: 26px;
  height: 120px;
  background: linear-gradient(180deg, #2c4f8f, #1b3366);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
  opacity: 0.9;
}
.r-demacia .crest {
  top: 26px;
}
.r-demacia .hd .t {
  color: #1d2a44;
  text-shadow: none;
}
.r-demacia .nx-line b {
  color: #1d2a44;
}
.r-demacia .tab {
  background: rgba(29, 42, 68, 0.08);
  color: rgba(29, 42, 68, 0.7);
}
.r-demacia .tab.on {
  background: #2c4f8f;
  color: #fff;
}
.r-demacia .th b {
  color: #b0281e;
}
.r-demacia .ft span {
  color: #1d2a44;
}
.r-demacia .s.own::after {
  color: #1e8a3a;
  text-shadow: 0 0 2px #fff;
}
.r-demacia .ft {
  right: 56px;
}
.r-demacia .th b {
  color: #b0281e;
}
</style>
<style src="../hint-tail.css"></style>
