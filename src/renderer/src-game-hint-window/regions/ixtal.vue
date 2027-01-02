<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 试炼', '阵亡 · 新生']
const DECOR: HintDecor[] = [
  { a: '05', cls: 'gems' },
  { a: '09', cls: 'vine' }
]
</script>

<style>
/* ===== 以绪塔尔：神庙 — 阶梯神庙轮廓、藤蔓角、宝石、石刻格 ===== */
.r-ixtal {
  --a: #41e0a0;
  --a2: #ffb347;
  --ink: #effbf3;
  --shape: polygon(
    0 18px,
    18px 18px,
    18px 9px,
    36px 9px,
    36px 0,
    calc(100% - 36px) 0,
    calc(100% - 36px) 9px,
    calc(100% - 18px) 9px,
    calc(100% - 18px) 18px,
    100% 18px,
    100% 100%,
    0 100%
  );
  --slot: polygon(0 0, 100% 0, 100% 100%, 0 100%);
  --frame: linear-gradient(180deg, #9ab08a, #4a5a3a);
}
.r-ixtal::after {
  background:
    repeating-linear-gradient(90deg, transparent 0 30px, rgba(0, 0, 0, 0.12) 30px 31px),
    linear-gradient(170deg, #285c40, #0a1a12);
}
.r-ixtal .vine {
  /* 1.6.102：缩小，不再压住左下 IXTAL */
  left: -4px;
  bottom: -6px;
  width: 44px;
  opacity: 0.7;
  transform: scaleY(-1);
}
.r-ixtal .gems {
  right: 4px;
  top: 22px;
  width: 46px;
  opacity: 0.85;
}
.r-ixtal .steps {
  position: absolute;
  z-index: 3;
  left: 14px;
  right: 14px;
  bottom: 18px;
  height: 4px;
  background: repeating-linear-gradient(
    90deg,
    #41e0a0 0 10px,
    transparent 10px 14px,
    #ffb347 14px 18px,
    transparent 18px 22px
  );
  opacity: 0.45;
}
.r-ixtal .body {
  top: 22px;
  right: 18px;
}
/* 1.6.102：只有标题和标签让出右上宝石，下面几行放宽 */
.r-ixtal .hd,
.r-ixtal .tabs {
  margin-right: 34px;
}
.r-ixtal .ft {
  left: 40px;
}
.r-ixtal .crest {
  top: 36px;
}
.r-ixtal .s {
  box-shadow: inset 0 0 0 1px #9ab08a;
  outline: 1px solid rgba(65, 224, 160, 0.25);
  outline-offset: 1px;
}
.r-ixtal .tab {
  border: 1px solid rgba(154, 176, 138, 0.4);
  background: transparent;
}
.r-ixtal .tab.on {
  background: #41e0a0;
}
.r-ixtal .steps {
  display: none;
}
</style>
<style src="../hint-tail.css"></style>
