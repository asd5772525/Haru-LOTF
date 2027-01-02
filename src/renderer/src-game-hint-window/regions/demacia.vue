<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 德玛西亚：白金盾 — 白大理石亮面、金色折角线 + 蓝宝石、蓝色绶带、深字
const FRAME: HintFrameTokens = {
  titles: ['开局 · 先锋', '阵亡 · 集结'],
  a: '#c99a2e',
  a2: '#2c4f8f',
  ink: '#1d2a44',
  shape: `polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px),
    calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)`,
  slot: `polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px),
    calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px)`,
  frame: 'linear-gradient(135deg, #f6dd8e, #b98a28 50%, #f6dd8e)',
  fill: `radial-gradient(80% 80% at 80% 0, #ffffff, transparent 70%),
    linear-gradient(160deg, #f2efe6, #d4dbe8)`,
  decor: [
    // 1.6.103：角件改纯 CSS（原图 13 是从大画框裁下来的一块，右边和下边是硬切口）
    { cls: 'sash', at: { left: 30, top: 0, width: 26, height: 120, opacity: 0.9, z: 3 } },
    { cls: 'trim tl', at: { left: 4, top: 4, width: 30, height: 30, z: 4 } },
    {
      cls: 'trim br',
      at: { right: 4, bottom: 4, width: 30, height: 30, z: 4, transform: 'rotate(180deg)' }
    }
  ],
  crest: { top: 26 },
  ft: { right: 56 }
}
</script>

<style>
/* ===== 德玛西亚：纹理部分（位置在 FRAME 令牌里） ===== */
.r-demacia > .bg {
  opacity: 0.16;
  mix-blend-mode: multiply;
}
.r-demacia .trim::before {
  /* 金色折角线，沿卡片的切角走，线往外淡出 */
  content: '';
  position: absolute;
  inset: 0;
  border-top: 2px solid #c99a2e;
  border-left: 2px solid #c99a2e;
  clip-path: polygon(7px 0, 100% 0, 100% 100%, 0 100%, 0 7px);
  -webkit-mask:
    linear-gradient(90deg, #000 40%, transparent) top / 100% 2px no-repeat,
    linear-gradient(180deg, #000 40%, transparent) left / 2px 100% no-repeat;
}
.r-demacia .trim::after {
  /* 切角上的斜边和宝石 */
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 8px;
  height: 8px;
  background: linear-gradient(135deg, #5d8ae0, #1b3366);
  border: 1.5px solid #e9c868;
  transform: translate(1px, 1px) rotate(45deg);
  box-shadow: 0 0 4px rgba(44, 79, 143, 0.6);
}
.r-demacia .sash {
  background: linear-gradient(180deg, #2c4f8f, #1b3366);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
}
.r-demacia .hd .t {
  color: #1d2a44;
  text-shadow: none;
}
.r-demacia .nx-line b {
  color: #1d2a44;
}
.r-demacia .tab {
  background: rgba(29, 42, 68, 0.08);
  color: rgba(29, 42, 68, 0.7);
}
.r-demacia .tab.on {
  background: #2c4f8f;
  color: #fff;
}
.r-demacia .ft span {
  color: #1d2a44;
}
.r-demacia .th b {
  color: #b0281e;
}
</style>
<style src="../hint-tail.css"></style>
