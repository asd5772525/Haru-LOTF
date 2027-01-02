<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 1.6.79：无归属 — 金框角饰压左上 + 面具灵旗 + 星点，一半金一半青（双面具）
const FRAME: HintFrameTokens = {
  titles: ['开局 · 启程', '阵亡 · 驻足'],
  a: '#e6c27a',
  a2: '#5fe3d0',
  ink: '#eef0ff',
  shape: 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)',
  slot: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
  frame: 'linear-gradient(90deg, #e6c27a, #8a6a34 48%, #2a8f84 52%, #5fe3d0)',
  fill: `radial-gradient(60% 70% at 16% 38%, rgba(230, 194, 122, 0.2), transparent),
    radial-gradient(50% 60% at 92% 70%, rgba(95, 227, 208, 0.14), transparent),
    linear-gradient(165deg, #18184a, #05050f)`,
  decor: [
    // 1.6.104：原来 -4px 伸出窗口，角饰外沿在左上切角处被窗口边硬切，改为贴齐窗口角
    { a: '09', cls: 'corner', at: { left: 0, top: 0, width: 54, opacity: 0.9, z: 4 } },
    // 1.6.101：原来从顶上挂下来压住计数和标签，挪到标签下面、缩小、垫在文字底下
    { a: '10', cls: 'flag', at: { right: 2, top: 58, height: 76, opacity: 0.45, z: 1 } },
    { cls: 'dust', at: { inset: 0, z: 2 } }
  ],
  body: { right: 40 }
}
</script>

<style src="../hint-tail.css"></style>
<style>
/* ===== 1.6.79 符文之地（无归属）：流浪者 — 纹理部分（位置在 FRAME 令牌里） ===== */
.r-runeterra .dust {
  background:
    radial-gradient(1px 1px at 34% 22%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 62% 76%, #b8fff3, transparent),
    radial-gradient(1.5px 1.5px at 80% 30%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 48% 52%, #fff6, transparent);
}
.r-runeterra .hd .t {
  color: #f3dca8;
  text-shadow: 0 0 6px rgba(230, 194, 122, 0.45);
}
.r-runeterra .s.nx {
  box-shadow:
    0 0 0 1px #5fe3d0,
    0 0 8px rgba(95, 227, 208, 0.6);
}
.r-runeterra .tab {
  border-bottom: 1px solid rgba(95, 227, 208, 0.35);
}
</style>
