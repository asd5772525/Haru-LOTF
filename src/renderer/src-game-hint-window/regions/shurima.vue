<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 飞升', '阵亡 · 重生']
const DECOR: HintDecor[] = [{ a: '05', cls: 'sun' }, { a: '07', cls: 'obelisk' }, { cls: 'glyph' }]
</script>

<style>
/* ===== 恕瑞玛：日轮 — 阶梯缺角砂岩、身后太阳圆盘、方尖碑立柱、象形纹带 ===== */
.r-shurima {
  --a: #f3c34a;
  --a2: #3fa3d9;
  --ink: #fbf1dc;
  --shape: polygon(
    14px 0,
    calc(100% - 14px) 0,
    calc(100% - 14px) 7px,
    100% 7px,
    100% calc(100% - 7px),
    calc(100% - 14px) calc(100% - 7px),
    calc(100% - 14px) 100%,
    14px 100%,
    14px calc(100% - 7px),
    0 calc(100% - 7px),
    0 7px,
    14px 7px
  );
  --slot: polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 0 100%);
  --frame: linear-gradient(180deg, #ffe08a, #b0781e);
}
.r-shurima::after {
  background:
    radial-gradient(70% 90% at 12% 40%, rgba(243, 195, 74, 0.35), transparent 60%),
    linear-gradient(160deg, #4a2a0c, #1a0d05);
}
.r-shurima .sun {
  left: -10px;
  top: -8px;
  width: 118px;
  opacity: 0.55;
  z-index: 2;
  animation: none;
}
.r-shurima .obelisk {
  right: 4px;
  top: 8px;
  height: 148px;
  width: 34px;
  opacity: 0.45;
}
.r-shurima .body {
  right: 36px;
}
.r-shurima .glyph {
  position: absolute;
  z-index: 3;
  left: 14px;
  right: 14px;
  bottom: 18px;
  height: 3px;
  background: repeating-linear-gradient(
    90deg,
    #f3c34a 0 6px,
    transparent 6px 9px,
    #3fa3d9 9px 11px,
    transparent 11px 14px
  );
  opacity: 0.5;
}
.r-shurima .hd .t {
  color: #ffe7a8;
}
.r-shurima .tab.on {
  background: linear-gradient(180deg, #ffe08a, #d29a2e);
}
.r-shurima .glyph {
  top: 3px;
  bottom: auto;
  left: 24px;
  right: 24px;
}
</style>
<style src="../hint-tail.css"></style>
