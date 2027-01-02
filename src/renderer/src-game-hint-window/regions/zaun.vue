<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 祖安：管线 — 锈管贯穿、发光毒液进度、警示条脚、烧瓶
const FRAME: HintFrameTokens = {
  titles: ['开局 · 超频', '阵亡 · 重启'],
  a: '#7dff4a',
  a2: '#ff4fb4',
  ink: '#e9f3e2',
  shape: 'polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
  slot: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)',
  frame: 'linear-gradient(135deg, #7dff4a, #2c4a1e 50%, #6a4a2a)',
  fill: `radial-gradient(60% 70% at 15% 70%, rgba(125, 255, 74, 0.2), transparent),
    linear-gradient(160deg, #16281a, #060906)`,
  decor: [
    { a: '05', cls: 'flask', at: { left: 4, top: 70, width: 62, opacity: 0.75, z: 3 } },
    {
      cls: 'hazard',
      at: { left: '1.5px', right: '1.5px', bottom: '1.5px', height: 6, opacity: 0.55, z: 3 }
    }
  ],
  crest: { left: 16, top: 12, size: 66 },
  ft: { bottom: 10 }
}
</script>

<style>
/* ===== 祖安：纹理部分（位置在 FRAME 令牌里） ===== */
.r-zaun .slots {
  position: relative;
  margin-bottom: 9px;
}
/* 1.6.101：导管贴在装备槽下沿（原来固定 top:112px，有 A/B/C 标签时横穿装备槽） */
.r-zaun .slots::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6px;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #7dff4a 0 34%, #2a3a22 34%);
  box-shadow:
    0 0 6px rgba(125, 255, 74, 0.5),
    inset 0 0 0 1px #6a4a2a;
  pointer-events: none;
}
.r-zaun .hazard {
  background: repeating-linear-gradient(135deg, #d8ff3a 0 6px, #111 6px 12px);
}
.r-zaun .tab.on {
  color: #061;
}
</style>
<style src="../hint-tail.css"></style>
