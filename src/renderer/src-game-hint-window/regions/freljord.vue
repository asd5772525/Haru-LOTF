<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 弗雷尔卓德：冰晶 — 碎冰切角、霜边、冰晶破框、六角冰格
const FRAME: HintFrameTokens = {
  titles: ['开局 · 狩猎', '阵亡 · 回暖'],
  a: '#5ee0ff',
  a2: '#e7d3a8',
  ink: '#eef6fb',
  shape: `polygon(26px 0, 100% 0, 100% 12px, 100% calc(100% - 26px), calc(100% - 12px) 100%,
    0 100%, 0 calc(100% - 12px), 0 26px)`,
  slot: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)',
  frame: 'linear-gradient(135deg, #bff4ff, #5ee0ff 40%, #2a6a8a)',
  fill: 'linear-gradient(160deg, rgba(40, 90, 130, 0.95), #06121c)',
  decor: [
    // 1.6.104：原来伸出窗口 14/20px，冰晶尖和左侧在切角处被窗口边削平；收进窗口、略缩
    { a: '05', cls: 'crystal', at: { left: 0, top: 0, width: 72, opacity: 0.85, z: 3 } },
    { cls: 'frost', at: { inset: '1.5px', z: 2 } }
  ],
  crest: { top: 40 }
}
</script>

<style>
/* ===== 弗雷尔卓德：纹理部分（位置在 FRAME 令牌里） ===== */
.r-freljord .frost {
  clip-path: var(--shape);
  background:
    radial-gradient(60% 40% at 50% 0, rgba(255, 255, 255, 0.18), transparent),
    repeating-linear-gradient(60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px),
    repeating-linear-gradient(-60deg, transparent 0 14px, rgba(255, 255, 255, 0.04) 14px 15px);
  box-shadow: inset 0 0 18px rgba(190, 240, 255, 0.35);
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
