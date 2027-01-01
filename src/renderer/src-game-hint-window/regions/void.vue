<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 进化', '阵亡 · 孵化']
const DECOR: HintDecor[] = [
  { a: '09', cls: 'tendril' },
  { a: '05', cls: 'shard' },
  { cls: 'veins' }
]
</script>

<style>
/* ===== 虚空：甲壳 — 不规则有机外形、触须角、紫色裂纹、眼睛徽记 ===== */
.r-void {
  --a: #c45cff;
  --a2: #4ff0ff;
  --ink: #f1e6ff;
  --shape: polygon(
    0 12px,
    12px 0,
    40% 4px,
    70% 0,
    100% 8px,
    100% 60%,
    97% 100%,
    60% 96%,
    20% 100%,
    0 92%
  );
  --slot: polygon(30% 0, 100% 15%, 85% 100%, 0 85%);
  --frame: linear-gradient(135deg, #c45cff, #3a1060 50%, #4ff0ff);
}
.r-void::after {
  background:
    radial-gradient(40% 60% at 20% 45%, rgba(196, 92, 255, 0.3), transparent),
    linear-gradient(160deg, #2a0b44, #05020a);
}
.r-void .tendril {
  right: -10px;
  bottom: -12px;
  width: 90px;
  opacity: 0.6;
  /* 1.6.101：原图是左上角，贴右下只需转 180°（原来又镜像了一次，方向反了） */
  transform: rotate(180deg);
}
.r-void .shard {
  left: 44px;
  top: 96px;
  width: 52px;
  opacity: 0.6;
  z-index: 3;
}
.r-void .veins {
  position: absolute;
  z-index: 2;
  inset: 0;
  background:
    radial-gradient(
      circle at 30% 40%,
      transparent 30px,
      rgba(196, 92, 255, 0.12) 31px,
      transparent 33px
    ),
    radial-gradient(
      circle at 30% 40%,
      transparent 50px,
      rgba(79, 240, 255, 0.08) 51px,
      transparent 53px
    );
}
.r-void .crest {
  top: 22px;
}
.r-void .hd .t {
  color: #ecd2ff;
  text-shadow: 0 0 10px #c45cff;
}
.r-void .tab {
  clip-path: polygon(4px 0, 100% 3px, calc(100% - 4px) 100%, 0 calc(100% - 2px));
}
</style>
<style src="../hint-tail.css"></style>
