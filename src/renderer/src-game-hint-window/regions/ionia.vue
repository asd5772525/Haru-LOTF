<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 艾欧尼亚：卷轴 — 圆角绢面、墨晕、樱枝探出、莲台托徽
const FRAME: HintFrameTokens = {
  titles: ['开局 · 花开', '阵亡 · 冥想'],
  a: '#3fd4b4',
  a2: '#f3b6c8',
  ink: '#f4efe6',
  slotr: '50%',
  frame: 'linear-gradient(90deg, #3fd4b4, #f3b6c8)',
  fill: `radial-gradient(120% 90% at 0% 100%, rgba(63, 212, 180, 0.25), transparent 60%),
    radial-gradient(80% 80% at 100% 0%, rgba(243, 182, 200, 0.22), transparent 60%),
    linear-gradient(160deg, #1d2346, #0c1a24)`,
  radius: '18px 4px 18px 4px',
  decor: [
    // 1.6.102：原来盖住右上计数，缩小；1.6.104：不再伸出窗口（枝干被窗口边切成直角），
    // 收进标题行右侧让出的 40px 里
    { a: '03', cls: 'blossom', at: { right: 0, top: 0, width: 42, opacity: 0.45 } },
    { a: '05', cls: 'lotus', at: { left: 8, top: 84, width: 80, opacity: 0.85, z: 3 } }
  ],
  crest: { top: 18 },
  head: { padRight: 40 }
}
</script>

<style>
/* ===== 艾欧尼亚：纹理部分（位置在 FRAME 令牌里） ===== */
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
</style>
<style src="../hint-tail.css"></style>
