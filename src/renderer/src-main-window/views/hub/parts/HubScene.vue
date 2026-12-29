<template>
  <!-- 场景：天空 / 物件 / 氛围件 / 粒子 / 暗角（都不接收鼠标） -->
  <div class="sky" aria-hidden="true" />
  <img
    v-for="(d, i) in decor"
    :key="`${themeKey}-${i}`"
    class="decor"
    :class="{ 'is-main': d.a === 'main' }"
    :src="d.src"
    alt=""
    draggable="false"
    :style="{
      left: `${d.x}px`,
      top: `${d.y}px`,
      width: `${d.w}px`,
      zIndex: d.z ?? 0,
      opacity: d.o ?? 1,
      transform: d.flip ? 'scaleX(-1)' : undefined
    }"
  />
  <!-- 1.6.79：氛围件（雾带 / 拱门顶饰 / 火盆 / 光点），不接收鼠标、不压文字 -->
  <img
    v-for="(d, i) in atmos"
    :key="`${themeKey}-at-${i}`"
    class="atmos"
    :class="`atmos--${d.a}`"
    :src="d.src"
    alt=""
    draggable="false"
    :style="{
      left: `${d.x}px`,
      top: `${d.y}px`,
      width: `${d.w}px`,
      zIndex: d.z ?? 0,
      opacity: d.o ?? 1,
      transform: d.flip ? 'scaleX(-1)' : undefined
    }"
  />
  <div class="particles" :class="`p-${particle}`" aria-hidden="true">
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
  <div class="shade" aria-hidden="true" />
</template>

<script setup lang="ts">
import type { Decor } from '@shared/haru/hub-regions'

defineProps<{
  themeKey: string
  particle: string
  /** 场景物件（已解析成图片地址） */
  decor: (Decor & { src: string })[]
  atmos: (Decor & { src: string })[]
}>()

// 粒子：固定伪随机位置
const particles = Array.from({ length: 26 }, (_, i) => {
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
.sky {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      120% 70% at 50% 18%,
      color-mix(in srgb, var(--rg-accent) 18%, transparent),
      transparent 60%
    ),
    linear-gradient(180deg, var(--rg-sky1), var(--rg-sky2) 78%);
}
.atmos {
  position: absolute;
  pointer-events: none;
}
/* 雾带拉满舞台宽度、压低高度并羽化，像贴地的雾 */
.atmos--fog {
  height: 200px;
  filter: blur(2px);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
}
.atmos--brazier {
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.5));
}
.decor {
  position: absolute;
  pointer-events: none;
  filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.45));
}
/* 1.6.71：主图是方形原画，四边羽化融进背景，不露出矩形边框 */
.decor.is-main {
  -webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%);
  mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%);
  filter: none;
}
.shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(90% 80% at 50% 45%, transparent 55%, rgba(0, 0, 0, 0.55)),
    linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.35),
      transparent 14%,
      transparent 80%,
      rgba(0, 0, 0, 0.55)
    );
  z-index: 2;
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
  background: #f5d38a;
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
  background: #fff3a0;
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
