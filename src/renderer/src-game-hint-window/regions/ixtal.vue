<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 以绪塔尔：神庙 — 阶梯神庙轮廓、藤蔓角、宝石、石刻格
const FRAME: HintFrameTokens = {
  titles: ['开局 · 试炼', '阵亡 · 新生'],
  a: '#41e0a0',
  a2: '#ffb347',
  ink: '#effbf3',
  shape: `polygon(0 18px, 18px 18px, 18px 9px, 36px 9px, 36px 0, calc(100% - 36px) 0,
    calc(100% - 36px) 9px, calc(100% - 18px) 9px, calc(100% - 18px) 18px, 100% 18px, 100% 100%,
    0 100%)`,
  slot: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)',
  frame: 'linear-gradient(180deg, #9ab08a, #4a5a3a)',
  fill: `repeating-linear-gradient(90deg, transparent 0 30px, rgba(0, 0, 0, 0.12) 30px 31px),
    linear-gradient(170deg, #285c40, #0a1a12)`,
  decor: [
    { a: '05', cls: 'gems', at: { right: 4, top: 22, width: 46, opacity: 0.85 } },
    // 1.6.102：缩小，不再压住左下 IXTAL
    {
      a: '09',
      cls: 'vine',
      at: { left: -4, bottom: -6, width: 44, opacity: 0.7, transform: 'scaleY(-1)' }
    }
  ],
  crest: { top: 36 },
  body: { top: 22, right: 18 },
  // 1.6.102：只有标题和标签让出右上宝石，下面几行放宽
  head: { marginRight: 34 },
  ft: { left: 40 }
}
</script>

<style>
/* ===== 以绪塔尔：纹理部分（位置在 FRAME 令牌里） ===== */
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
</style>
<style src="../hint-tail.css"></style>
