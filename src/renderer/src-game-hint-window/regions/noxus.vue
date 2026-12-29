<template>
  <HintCard :titles="TITLES" :decor="DECOR" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintDecor } from '../hint-types'

const TITLES: [string, string] = ['开局 · 出征', '阵亡 · 重整']
const DECOR: HintDecor[] = [
  { a: '03', cls: 'banner' },
  { a: '05', cls: 'axes' }
]
</script>

<style>
/* ===== 诺克萨斯：战旗 — 斜切铁框、左侧悬垂战旗、交叉战斧、刮痕 ===== */
.r-noxus {
  --a: #e0303f;
  --a2: #c9a27a;
  --ink: #efe4d6;
  --bg0: #2a0b0d;
  --bg1: #0b0708;
  --shape: polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px);
  --slot: polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px);
  --frame: linear-gradient(135deg, #e0303f, #5a1418 40%, #c9a27a);
}
.r-noxus .banner {
  left: 2px;
  top: -6px;
  width: 40px;
  height: 150px;
  opacity: 0.9;
}
.r-noxus .axes {
  left: 20px;
  top: 22px;
  width: 88px;
  opacity: 0.5;
  z-index: 3;
}
.r-noxus .crest {
  left: 22px;
}
.r-noxus .hd .t {
  font-weight: 900;
  letter-spacing: 0.2em;
}
.r-noxus .tab {
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
}
.r-noxus::after {
  background:
    repeating-linear-gradient(115deg, transparent 0 22px, rgba(224, 48, 63, 0.06) 22px 23px),
    linear-gradient(160deg, #2a0b0d, #0b0708);
}
</style>
<style src="../hint-tail.css"></style>
