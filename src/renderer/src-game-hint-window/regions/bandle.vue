<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 班德尔城：蘑菇屋 — 大圆角木框、暖色、蘑菇探头、叶片角、橡果槽
const FRAME: HintFrameTokens = {
  titles: ['开局 · 冒险', '阵亡 · 打盹'],
  a: '#ffcf4a',
  a2: '#ff7a59',
  ink: '#fff8e6',
  slotr: '9px',
  frame: 'linear-gradient(180deg, #c98a3e, #7a4a1e)',
  fill: `radial-gradient(80% 60% at 50% 0, rgba(124, 194, 232, 0.35), transparent),
    linear-gradient(170deg, #2f4a2a, #16220f)`,
  radius: '22px',
  decor: [
    // 1.6.102：原来 74px 压住威胁行和右下地名，缩小并垫到文字底下
    // 1.6.104：两件都不再伸出窗口（22px 圆角外被窗口边切直），贴齐窗口角
    { a: '05', cls: 'mush', at: { right: 0, bottom: 0, width: 46, opacity: 0.8, z: 2 } },
    { a: '09', cls: 'leaf', at: { left: 0, top: 0, width: 54, opacity: 0.8, z: 3 } }
  ],
  crest: { top: 30 },
  body: { right: 34 },
  ft: { right: 70 }
}
</script>

<style>
/* ===== 班德尔城：纹理部分（位置在 FRAME 令牌里） ===== */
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
</style>
<style src="../hint-tail.css"></style>
