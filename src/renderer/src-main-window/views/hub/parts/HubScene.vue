<template>
  <!-- 1.6.82：分层场景 L0 远景 / L1 主建筑（轻浮动 + 鼠标视差）/ L2 前景（压在面板下面）。都不接收鼠标 -->
  <!-- 1.6.83：远景和压暗铺到舞台外（窗口比 1280×760 宽或高时两边不露底） -->
  <div class="far" :class="{ 'is-switching': switching }" aria-hidden="true">
    <div class="l0" :style="layers?.bg ? { backgroundImage: `url(${layers.bg})` } : undefined" />
    <div class="vig" />
  </div>
  <div class="scene" :class="{ 'is-switching': switching }" aria-hidden="true">
    <div v-if="layers?.landmark" class="l1" :style="box(landmark)">
      <!-- 1.6.95：漂浮动画放在外层，阴影图层不随帧重算 -->
      <span class="l1__float">
        <img :src="layers.landmark" alt="" draggable="false" decoding="async" @error="hide" />
      </span>
    </div>
    <div class="particles" :class="`p-${particle}`">
      <i
        v-for="(p, i) in particles"
        :key="i"
        :style="{
          left: p.left,
          top: p.top,
          animationDelay: p.animationDelay,
          animationDuration: p.animationDuration,
          opacity: p.opacity,
          '--s': p.scale
        }"
      />
    </div>
    <div v-if="layers?.fg" class="l2" :style="{ backgroundImage: `url(${layers.fg})` }" />
  </div>
  <div class="title">
    <b>{{ name }}</b>
    <i>{{ latin }} · {{ place }}</i>
  </div>
  <!-- 换城邦：印环 + 光晕（只动 opacity / transform） -->
  <div v-if="switching" class="fx" aria-hidden="true" :style="fxStyle">
    <img class="fx__glow" :src="FX.glow" alt="" />
    <img class="fx__outer" :src="FX.outer" alt="" />
    <img class="fx__inner" :src="FX.inner" alt="" />
  </div>
</template>

<script setup lang="ts">
import type { Box } from '@shared/haru/hub-regions'
import { computed } from 'vue'

import glow from '../../../assets/hub/fx/region-glow.webp?no-inline'
import inner from '../../../assets/hub/fx/seal-ring-inner.webp?no-inline'
import outer from '../../../assets/hub/fx/seal-ring-outer.webp?no-inline'
import type { HubLayerSet } from '../layers'

const props = defineProps<{
  layers: HubLayerSet | null
  particle: string
  name: string
  latin: string
  place: string
  landmark: Box
  /** 印环中心（核心位置） */
  center: { x: number; y: number }
  switching: boolean
}>()

const FX = { glow, inner, outer }
const box = (b: Box) => ({
  left: `${b.x}px`,
  top: `${b.y}px`,
  width: `${b.w}px`,
  height: `${b.h}px`
})
const fxStyle = computed(() => ({ left: `${props.center.x}px`, top: `${props.center.y}px` }))
const hide = (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden')

// 粒子：固定伪随机位置（数量减到 18 个）
const particles = Array.from({ length: 18 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 97.13 + n * 13.7) + 1) / 2) % 1
  return {
    left: `${Math.round(r(1) * 100)}%`,
    top: `${Math.round(r(2) * 100)}%`,
    animationDelay: `${(r(3) * 12).toFixed(1)}s`,
    animationDuration: `${(9 + r(4) * 10).toFixed(1)}s`,
    opacity: (0.35 + r(5) * 0.6).toFixed(2),
    scale: (0.6 + r(6) * 0.9).toFixed(2)
  }
})
</script>

<style scoped>
.far {
  position: absolute;
  inset: -140px -260px;
  pointer-events: none;
  background: linear-gradient(180deg, var(--rg-sky1), var(--rg-sky2) 78%);
}
.scene {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.l0 {
  position: absolute;
  inset: -16px;
  background: center / cover no-repeat;
  transform: translate3d(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -4px), 0);
  will-change: transform;
}
/* 舞台边在 260/1800 = 14.4%、上下 140px 处；比例换算自 1.6.82 的舞台内压暗 */
.vig {
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    linear-gradient(
      90deg,
      rgba(1, 8, 16, 0.72) 0,
      rgba(1, 8, 16, 0.72) 14.4%,
      rgba(1, 8, 16, 0.2) 32.9%,
      transparent 41.4%,
      transparent 58.6%,
      rgba(1, 8, 16, 0.2) 67.1%,
      rgba(1, 8, 16, 0.72) 85.6%,
      rgba(1, 8, 16, 0.72) 100%
    ),
    linear-gradient(0deg, rgba(1, 8, 16, 0.75) 140px, transparent 330px),
    linear-gradient(180deg, rgba(1, 8, 16, 0.6) 140px, transparent 262px);
}
.l1 {
  position: absolute;
  z-index: 1;
  transform: translate3d(calc(var(--px, 0) * 10px), calc(var(--py, 0) * 6px), 0);
  will-change: transform;
}
.l1 img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center top;
  filter: drop-shadow(0 18px 24px rgba(0, 0, 0, 0.55));
}
.l1__float {
  display: block;
  width: 100%;
  height: 100%;
  will-change: transform;
  animation: float 6s ease-in-out infinite alternate;
}
@keyframes float {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(0, -8px, 0);
  }
}
.l2 {
  position: absolute;
  left: -20px;
  right: -20px;
  bottom: -6px;
  height: 236px;
  z-index: 2;
  background: center bottom / 100% 100% no-repeat;
  /* 前景中间 600 留空，内侧边缘羽化，不露硬边 */
  -webkit-mask-image: linear-gradient(
    90deg,
    transparent 0,
    #000 3%,
    #000 22%,
    transparent 31.5%,
    transparent 68.5%,
    #000 78%,
    #000 97%,
    transparent 100%
  );
  mask-image: linear-gradient(
    90deg,
    transparent 0,
    #000 3%,
    #000 22%,
    transparent 31.5%,
    transparent 68.5%,
    #000 78%,
    #000 97%,
    transparent 100%
  );
  transform: translate3d(calc(var(--px, 0) * -14px), 0, 0);
  will-change: transform;
}
.title {
  position: absolute;
  left: 50%;
  top: 18px;
  z-index: 5;
  transform: translateX(-50%);
  max-width: 420px;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.9);
}
.title b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family:
    'Noto Serif SC', 'Source Han Serif SC', 'Noto Serif CJK SC', 'Songti SC', STSong, SimSun, serif;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 10px;
  padding-left: 10px;
  color: #f6ecd6;
}
.title i {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  font-style: normal;
  font-size: 11px;
  letter-spacing: 5px;
  color: var(--rg-accent2);
}
.title::after {
  content: '';
  display: block;
  width: 220px;
  height: 1px;
  margin: 7px auto 0;
  background: linear-gradient(90deg, transparent, var(--rg-accent2), transparent);
}

/* ===== 换城邦 ===== */
.is-switching .l0,
.is-switching .l1,
.is-switching .l2 {
  animation: scene-in 1s ease-out both;
}
@keyframes scene-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.fx {
  position: absolute;
  z-index: 8;
  width: 0;
  height: 0;
  pointer-events: none;
}
.fx img {
  position: absolute;
  left: -230px;
  top: -230px;
  width: 460px;
  height: 460px;
  opacity: 0;
}
.fx__glow {
  animation: fx-glow 1s ease-out both;
}
.fx__outer {
  animation: fx-ring 1s ease-out both;
}
.fx__inner {
  animation: fx-ring-rev 1s ease-out both;
}
@keyframes fx-glow {
  0% {
    opacity: 0;
    transform: scale(0.6);
  }
  35% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: scale(1.5);
  }
}
@keyframes fx-ring {
  0% {
    opacity: 0;
    transform: scale(0.55) rotate(-40deg);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.25) rotate(40deg);
  }
}
@keyframes fx-ring-rev {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(50deg);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.05) rotate(-50deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .l1__float,
  .particles i,
  .is-switching .l0,
  .is-switching .l1,
  .is-switching .l2 {
    animation: none;
  }
  .fx {
    display: none;
  }
  .l0,
  .l1,
  .l2 {
    transform: none;
  }
}

/* ===== 粒子 ===== */
.particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}
.particles i {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rg-accent);
  transform: scale(var(--s));
  animation: drift linear infinite;
}
@keyframes drift {
  from {
    translate: 0 -40px;
  }
  to {
    translate: 60px 820px;
  }
}
@keyframes rise {
  from {
    translate: 0 40px;
  }
  to {
    translate: -30px -820px;
  }
}
@keyframes twinkle {
  0%,
  100% {
    opacity: 0.15;
  }
  50% {
    opacity: 1;
  }
}
.p-petals i {
  width: 9px;
  height: 6px;
  border-radius: 60% 0;
  background: var(--rg-accent2);
}
.p-snow i {
  background: #fff;
  width: 5px;
  height: 5px;
}
.p-sand i {
  /* 1.6.104：沙粒色跟城邦主题走（原为写死的沙金色） */
  background: var(--rg-accent2);
  width: 3px;
  height: 3px;
  animation-name: drift;
}
.p-embers i,
.p-sparks i {
  width: 3px;
  height: 3px;
  box-shadow: 0 0 6px var(--rg-accent);
  animation-name: rise;
}
.p-sparks i {
  background: var(--rg-accent2);
}
.p-smog i,
.p-mist i {
  width: 90px;
  height: 40px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--rg-accent) 25%, transparent);
  filter: blur(14px);
  animation-name: rise;
}
.p-rain i {
  width: 1px;
  height: 18px;
  border-radius: 0;
  background: rgba(200, 230, 255, 0.5);
}
.p-stars i,
.p-motes i,
.p-fireflies i {
  width: 3px;
  height: 3px;
  background: #fff;
  box-shadow: 0 0 8px var(--rg-accent2);
  animation-name: twinkle;
}
.p-motes i {
  background: var(--rg-accent);
}
.p-fireflies i {
  /* 1.6.104：萤火 = 主题副色提亮（原为写死的淡黄） */
  background: color-mix(in srgb, var(--rg-accent2) 45%, #fff);
}
.p-void i {
  width: 5px;
  height: 5px;
  background: var(--rg-accent2);
  box-shadow: 0 0 10px var(--rg-accent);
  animation-name: rise;
}
.p-leaves i {
  width: 10px;
  height: 5px;
  border-radius: 0 60%;
  background: var(--rg-accent);
}
</style>
