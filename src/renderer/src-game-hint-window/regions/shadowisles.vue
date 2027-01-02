<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 暗影岛：墓灯 — 拱顶墓碑形、雾气、悬挂魂灯、幽绿余光
const FRAME: HintFrameTokens = {
  titles: ['开局 · 游荡', '阵亡 · 复生'],
  a: '#5fffd0',
  a2: '#bfc7c4',
  ink: '#e4efea',
  shape: 'polygon(0 30px, 20px 8px, 60px 0, 100% 0, 100% 100%, 0 100%)',
  slot: 'polygon(50% 0, 100% 30%, 100% 100%, 0 100%, 0 30%)',
  frame: 'linear-gradient(180deg, #5fffd0, #244a42 50%, #0f2a2a)',
  fill: `radial-gradient(50% 60% at 18% 40%, rgba(95, 255, 208, 0.18), transparent),
    linear-gradient(170deg, #0f2626, #030606)`,
  decor: [
    { a: '04', cls: 'lantern', at: { right: 6, top: -10, width: 40, height: 80, opacity: 0.8 } },
    { cls: 'mist', at: { left: 0, right: 0, bottom: 0, height: 70, z: 3 } }
  ],
  // 1.6.102：只让出魂灯所在的标题行，下面几行放宽，威胁行不再被截断
  body: { right: 18 },
  head: { marginRight: 28 }
}
</script>

<style>
/* ===== 暗影岛：纹理部分（位置在 FRAME 令牌里） ===== */
.r-shadowisles .mist {
  background: linear-gradient(0deg, rgba(160, 220, 210, 0.16), transparent);
  filter: blur(4px);
}
.r-shadowisles .hd .t {
  color: #c8fff0;
  text-shadow: 0 0 8px rgba(95, 255, 208, 0.6);
}
.r-shadowisles .tab {
  border-bottom: 1px solid rgba(95, 255, 208, 0.35);
}
</style>
<style src="../hint-tail.css"></style>
