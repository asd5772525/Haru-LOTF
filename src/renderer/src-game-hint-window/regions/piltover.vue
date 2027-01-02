<template>
  <HintCard :frame="FRAME" />
</template>

<script setup lang="ts">
import HintCard from '../HintCard.vue'
import type { HintFrameTokens } from '../hint-types'

// 皮尔特沃夫：仪表 — 黄铜角件、蓝图网格、齿轮环、表盘计数
const FRAME: HintFrameTokens = {
  titles: ['开局 · 发明', '阵亡 · 校准'],
  a: '#4fc3ff',
  a2: '#d9a441',
  ink: '#f3efe6',
  slotr: '4px',
  frame: 'linear-gradient(135deg, #d9a441, #7a5a20 50%, #d9a441)',
  fill: `linear-gradient(rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(90deg, rgba(79, 195, 255, 0.07) 1px, transparent 1px) 0 0/12px 12px,
    linear-gradient(160deg, #1e2e4c, #0b111c)`,
  radius: '6px',
  decor: [
    // 1.6.101：黄铜角件原图是左下角（竖杆在左、横杆在下、流苏下垂），压两个下角，右下镜像
    { a: '09', cls: 'brass bl', at: { left: -2, bottom: -2, width: 34, opacity: 0.95, z: 6 } },
    {
      a: '09',
      cls: 'brass br',
      at: { right: -2, bottom: -2, width: 34, opacity: 0.95, z: 6, transform: 'scaleX(-1)' }
    },
    { cls: 'gear', at: { left: 8, top: 22, width: 84, height: 84, opacity: 0.7, z: 3 } }
  ],
  crest: { left: 14, top: 28 },
  body: { right: 30 },
  // 1.6.102：两个下角件让出位置，地名不再被压
  ft: { left: 34, right: 36 }
}
</script>

<style>
/* ===== 皮尔特沃夫：纹理部分（位置在 FRAME 令牌里） ===== */
.r-piltover .gear {
  border-radius: 50%;
  background: repeating-conic-gradient(#d9a441 0 6deg, transparent 6deg 15deg);
  -webkit-mask: radial-gradient(circle, transparent 36px, #000 37px, #000 41px, transparent 42px);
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
</style>
<style src="../hint-tail.css"></style>
