<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 巨神峰：星图 — 星空底、星座线把装备连起来、星盘球托徽
const FRAME: HintFrameTokens = {
  titles: ['开局 · 登顶', '阵亡 · 归位'],
  a: '#ffd27a',
  a2: '#c9b6ff',
  ink: '#f1eeff',
  shape: 'polygon(50% 0, 100% 0, 100% 100%, 0 100%, 0 0)',
  slotr: '50%',
  frame: 'linear-gradient(135deg, #ffd27a, #5a4aa0 50%, #c9b6ff)',
  fill: `radial-gradient(1px 1px at 20% 30%, #fff, transparent),
    radial-gradient(1px 1px at 70% 20%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 85% 70%, #fff, transparent),
    radial-gradient(1px 1px at 40% 80%, #fff, transparent),
    radial-gradient(1px 1px at 55% 45%, #fff, transparent),
    radial-gradient(70% 80% at 15% 30%, rgba(201, 182, 255, 0.25), transparent),
    linear-gradient(160deg, #1a1446, #05040f)`,
  radius: '40px 8px 8px 8px',
  decor: [
    { cls: 'stars', at: { inset: 0, z: 2 } },
    { a: '05', cls: 'orb', at: { left: 2, top: 4, width: 94, opacity: 0.5, z: 3 } }
  ],
  crest: { top: 24 }
}
</script>

<style>
/* ===== 巨神峰：纹理部分（位置在 FRAME 令牌里） ===== */
.r-targon .stars {
  background:
    radial-gradient(1px 1px at 30% 60%, #fff8, transparent),
    radial-gradient(1px 1px at 92% 35%, #fff8, transparent);
}
.r-targon .slots {
  gap: 9px;
  position: relative;
}
.r-targon .slots::before {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  top: 50%;
  border-top: 1px dashed rgba(255, 210, 122, 0.6);
}
.r-targon .s {
  border-radius: 50%;
}
.r-targon .tab {
  border-radius: 9px;
  background: rgba(201, 182, 255, 0.08);
}
</style>
<style src="../hint-tail.css"></style>
