<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 启程', '阵亡 · 驻足']
// 1.6.79：无归属 — 金框角饰 + 面具灵旗 + 星点，一半金一半青（双面具）
const DECOR: HintDecor[] = [
  { a: '09', cls: 'corner' },
  { a: '10', cls: 'flag' },
  { cls: 'dust' },
  { cls: 'split' }
]
</script>

<style src="../hint-tail.css"></style>
<style>
/* ===== 1.6.79 符文之地（无归属）：流浪者 — 金框角饰压左上、右侧面具灵旗、金青两半的双面具配色 ===== */
.r-runeterra {
  --a: #e6c27a;
  --a2: #5fe3d0;
  --ink: #eef0ff;
  --shape: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px);
  --slot: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  --frame: linear-gradient(90deg, #e6c27a, #8a6a34 48%, #2a8f84 52%, #5fe3d0);
}
.r-runeterra::after {
  background:
    radial-gradient(60% 70% at 16% 38%, rgba(230, 194, 122, 0.2), transparent),
    radial-gradient(50% 60% at 92% 70%, rgba(95, 227, 208, 0.14), transparent),
    linear-gradient(165deg, #18184a, #05050f);
}
.r-runeterra .corner {
  left: -4px;
  top: -4px;
  width: 58px;
  opacity: 0.9;
  z-index: 4;
}
.r-runeterra .flag {
  /* 1.6.101：原来从顶上挂下来压住计数和标签，挪到标签下面、缩小、垫在文字底下 */
  right: 2px;
  top: 58px;
  height: 76px;
  opacity: 0.45;
  z-index: 1;
}
.r-runeterra .dust {
  position: absolute;
  z-index: 2;
  inset: 0;
  background:
    radial-gradient(1px 1px at 34% 22%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 62% 76%, #b8fff3, transparent),
    radial-gradient(1.5px 1.5px at 80% 30%, #ffe9b8, transparent),
    radial-gradient(1px 1px at 48% 52%, #fff6, transparent);
}
.r-runeterra .split {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 10px;
  bottom: 10px;
  border-left: 1px solid rgba(230, 194, 122, 0.12);
}
.r-runeterra .body {
  right: 40px;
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
