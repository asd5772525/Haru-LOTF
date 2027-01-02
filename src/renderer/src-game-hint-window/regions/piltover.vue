<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 发明', '阵亡 · 校准']
const DECOR: HintDecor[] = [
  { a: '09', cls: 'brass bl' },
  { a: '09', cls: 'brass br' },
  { cls: 'gear' }
]
</script>

<style>
/* ===== 皮尔特沃夫：仪表 — 黄铜角件、蓝图网格、齿轮环、表盘计数 ===== */
.r-piltover {
  --a: #4fc3ff;
  --a2: #d9a441;
  --ink: #f3efe6;
  --slotr: 4px;
  --frame: linear-gradient(135deg, #d9a441, #7a5a20 50%, #d9a441);
}
.r-piltover::before,
.r-piltover::after,
.r-piltover > .bg {
  border-radius: 6px;
}
.r-piltover::after {
  background:
    linear-gradient(rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(90deg, rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(160deg, #1e2e4c, #0b111c);
}
.r-piltover .brass {
  width: 34px;
  opacity: 0.95;
  z-index: 6;
}
/* 1.6.101：黄铜角件原图是左下角（竖杆在左、横杆在下、流苏下垂），
   原来贴左上又转 180° 贴右下，两个都反了。改成压两个下角，右下镜像 */
.r-piltover .bl {
  left: -2px;
  bottom: -2px;
}
.r-piltover .br {
  right: -2px;
  bottom: -2px;
  transform: scaleX(-1);
}
.r-piltover .ft {
  /* 1.6.102：两个下角件让出位置，地名不再被压 */
  left: 34px;
  right: 36px;
}
.r-piltover .gear {
  position: absolute;
  z-index: 3;
  left: 8px;
  top: 22px;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  background: repeating-conic-gradient(#d9a441 0 6deg, transparent 6deg 15deg);
  -webkit-mask: radial-gradient(circle, transparent 36px, #000 37px, #000 41px, transparent 42px);
  opacity: 0.7;
}
.r-piltover .crest {
  left: 14px;
  top: 28px;
}
.r-piltover .hd .n {
  padding: 0 6px;
  border: 1px solid #d9a441;
  border-radius: 3px;
  font-size: 13px;
  color: #4fc3ff;
}
.r-piltover .s {
  box-shadow: inset 0 0 0 1px #d9a441;
}
.r-piltover .body {
  right: 30px;
}
</style>
<style src="../hint-tail.css"></style>
