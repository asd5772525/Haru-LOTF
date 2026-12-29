<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 起航', '阵亡 · 靠岸']
const DECOR: HintDecor[] = [
  { a: '05', cls: 'chest' },
  { cls: 'nail n1' },
  { cls: 'nail n2' },
  { cls: 'nail n3' },
  { cls: 'nail n4' }
]
</script>

<style>
/* ===== 比尔吉沃特：悬赏令 — 木板 + 钉、羊皮纸芯、宝箱、海怪绳角 ===== */
.r-bilgewater {
  --a: #ffb347;
  --a2: #3fc1b0;
  --ink: #f6ecd9;
  --slotr: 50%;
  --frame: linear-gradient(180deg, #6b4526, #3a2412);
}
.r-bilgewater::before,
.r-bilgewater::after,
.r-bilgewater > .bg {
  border-radius: 3px;
}
.r-bilgewater::after {
  background:
    repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 1px, transparent 1px 29px),
    repeating-linear-gradient(90deg, rgba(255, 200, 140, 0.03) 0 2px, transparent 2px 7px),
    linear-gradient(160deg, #3a2614, #1a1009);
}
.r-bilgewater .chest {
  left: 6px;
  top: 96px;
  width: 70px;
  opacity: 0.85;
  z-index: 3;
}
.r-bilgewater .rope {
  right: -6px;
  top: -8px;
  width: 60px;
  opacity: 0.7;
  transform: scaleX(-1);
}
.r-bilgewater .crest {
  top: 12px;
}
.r-bilgewater .nail {
  position: absolute;
  z-index: 6;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #e9d2a0, #5a4020);
}
.r-bilgewater .n1 {
  left: 5px;
  top: 5px;
}
.r-bilgewater .n2 {
  right: 5px;
  top: 5px;
}
.r-bilgewater .n3 {
  left: 5px;
  bottom: 5px;
}
.r-bilgewater .n4 {
  right: 5px;
  bottom: 5px;
}
.r-bilgewater .hd .t {
  color: #ffd79a;
  letter-spacing: 0.1em;
}
.r-bilgewater .tab {
  border-radius: 2px;
  border: 1px dashed rgba(255, 179, 71, 0.35);
  background: transparent;
}
.r-bilgewater .tab.on {
  background: #ffb347;
  border-style: solid;
}
.r-bilgewater .s {
  box-shadow: 0 0 0 1px #3a2412;
}
.r-bilgewater .rope {
  display: none;
}
</style>
<style src="../hint-tail.css"></style>
