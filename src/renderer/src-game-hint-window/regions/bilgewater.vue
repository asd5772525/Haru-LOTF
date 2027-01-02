<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 比尔吉沃特：悬赏令 — 木板 + 四角钉、羊皮纸芯、宝箱
const NAIL = { width: 6, height: 6, z: 6 }
const FRAME: HintFrameTokens = {
  titles: ['开局 · 起航', '阵亡 · 靠岸'],
  a: '#ffb347',
  a2: '#3fc1b0',
  ink: '#f6ecd9',
  slotr: '50%',
  frame: 'linear-gradient(180deg, #6b4526, #3a2412)',
  fill: `repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 1px, transparent 1px 29px),
    repeating-linear-gradient(90deg, rgba(255, 200, 140, 0.03) 0 2px, transparent 2px 7px),
    linear-gradient(160deg, #3a2614, #1a1009)`,
  radius: '3px',
  decor: [
    { a: '05', cls: 'chest', at: { left: 6, top: 96, width: 70, opacity: 0.85, z: 3 } },
    { cls: 'nail', at: { ...NAIL, left: 5, top: 5 } },
    { cls: 'nail', at: { ...NAIL, right: 5, top: 5 } },
    { cls: 'nail', at: { ...NAIL, left: 5, bottom: 5 } },
    { cls: 'nail', at: { ...NAIL, right: 5, bottom: 5 } }
  ],
  crest: { top: 12 }
}
</script>

<style>
/* ===== 比尔吉沃特：纹理部分（位置在 FRAME 令牌里） ===== */
.r-bilgewater .nail {
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #e9d2a0, #5a4020);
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
</style>
<style src="../hint-tail.css"></style>
