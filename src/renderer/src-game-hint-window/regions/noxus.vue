<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 诺克萨斯：战旗 — 斜切铁框、左侧悬垂战旗、交叉战斧、刮痕
const FRAME: HintFrameTokens = {
  titles: ['开局 · 出征', '阵亡 · 重整'],
  a: '#e0303f',
  a2: '#c9a27a',
  ink: '#efe4d6',
  shape: 'polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)',
  slot: 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)',
  frame: 'linear-gradient(135deg, #e0303f, #5a1418 40%, #c9a27a)',
  fill: `repeating-linear-gradient(115deg, transparent 0 22px, rgba(224, 48, 63, 0.06) 22px 23px),
    linear-gradient(160deg, #2a0b0d, #0b0708)`,
  decor: [
    { a: '03', cls: 'banner', at: { left: 2, top: -6, width: 40, height: 150, opacity: 0.9 } },
    { a: '05', cls: 'axes', at: { left: 20, top: 22, width: 88, opacity: 0.5, z: 3 } }
  ],
  crest: { left: 22 }
}
</script>

<style>
/* ===== 诺克萨斯：纹理部分（位置在 FRAME 令牌里） ===== */
.r-noxus .hd .t {
  font-weight: 900;
  letter-spacing: 0.2em;
}
.r-noxus .tab {
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
}
</style>
<style src="../hint-tail.css"></style>
