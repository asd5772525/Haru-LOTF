<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 恕瑞玛：日轮 — 阶梯缺角砂岩、身后太阳圆盘、方尖碑立柱、象形纹带
const FRAME: HintFrameTokens = {
  titles: ['开局 · 飞升', '阵亡 · 重生'],
  a: '#f3c34a',
  a2: '#3fa3d9',
  ink: '#fbf1dc',
  shape: `polygon(14px 0, calc(100% - 14px) 0, calc(100% - 14px) 7px, 100% 7px,
    100% calc(100% - 7px), calc(100% - 14px) calc(100% - 7px), calc(100% - 14px) 100%, 14px 100%,
    14px calc(100% - 7px), 0 calc(100% - 7px), 0 7px, 14px 7px)`,
  slot: 'polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 0 100%)',
  frame: 'linear-gradient(180deg, #ffe08a, #b0781e)',
  fill: `radial-gradient(70% 90% at 12% 40%, rgba(243, 195, 74, 0.35), transparent 60%),
    linear-gradient(160deg, #4a2a0c, #1a0d05)`,
  decor: [
    // 1.6.104：原来 -10/-8 伸出窗口，日轮圆盘左侧被切平；缩到 98px、圆心不变（仍在徽记正后方）
    { a: '05', cls: 'sun', at: { left: 0, top: 4, width: 98, opacity: 0.55, z: 2 } },
    { a: '07', cls: 'obelisk', at: { right: 4, top: 8, width: 34, height: 148, opacity: 0.45 } },
    {
      cls: 'glyph',
      at: { left: 24, right: 24, top: 3, bottom: 'auto', height: 3, opacity: 0.5, z: 3 }
    }
  ],
  body: { right: 36 }
}
</script>

<style>
/* ===== 恕瑞玛：纹理部分（位置在 FRAME 令牌里） ===== */
.r-shurima .glyph {
  background: repeating-linear-gradient(
    90deg,
    #f3c34a 0 6px,
    transparent 6px 9px,
    #3fa3d9 9px 11px,
    transparent 11px 14px
  );
}
.r-shurima .hd .t {
  color: #ffe7a8;
}
.r-shurima .tab.on {
  background: linear-gradient(180deg, #ffe08a, #d29a2e);
}
</style>
<style src="../hint-tail.css"></style>
