<template>
  <!-- 1.6.82：中央核心（代替「开始匹配」按钮和传送门）：点一下 = 当前状态唯一的主操作（useCoreAction）。
       1.6.97：核心 v2 素材——点亮环按进度露出（圆锥遮罩）；下方异形托台放两行字（模式名 / 状态）。
       拒绝不放在核心上。键盘：Tab 聚焦，Enter / 空格触发（原生 button） -->
  <div class="core-wrap" :style="wrapStyle">
    <button
      class="core"
      :class="[`is-${state}`, { 'is-busy': busy, 'is-locked': !canClick, 'has-lit': showLit }]"
      type="button"
      :disabled="!canClick"
      :aria-label="label"
      :title="label"
      @click="emit('activate')"
    >
      <i class="core__glow" />
      <i v-if="state === 'ready'" class="core__ripple" />
      <img v-if="base" class="core__base" :src="base" alt="" draggable="false" @error="hide" />
      <img v-if="ring" class="core__ring" :src="ring" alt="" draggable="false" @error="hide" />
      <img
        v-if="showLit"
        class="core__lit"
        :style="litStyle"
        :src="ringLit"
        alt=""
        draggable="false"
        @error="hide"
      />
      <img
        v-if="emblemSrc"
        :key="state === 'ready' ? 'ready' : 'idle'"
        class="core__emblem"
        :src="emblemSrc"
        alt=""
        draggable="false"
        @error="hide"
      />
    </button>
    <div
      class="core__plinth"
      :class="{ 'is-art': !!plinth }"
      :style="plinthStyle"
      role="status"
      aria-live="polite"
    >
      <div class="core__mode">{{ mode || '\u00a0' }}</div>
      <div class="core__status">{{ status }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Box } from '@shared/haru/hub-regions'
import { computed } from 'vue'

import type { CoreVisual } from '@main-window/composables/core-action'

/** idle = 可以开始；queue = 匹配中；ready = 找到对局待接受 / 要重连；game = 选人 / 对局 / 等待；off = 未连接 */
export type CoreState = CoreVisual

const props = defineProps<{
  box: Box
  base: string
  ring: string
  /** 1.6.97：整圈点亮的光环，按 progress 用圆锥遮罩露出 */
  ringLit?: string
  emblem: string
  ready: string
  /** 1.6.97：托台（960×128，显示 480×64，左右端各 160px@2x，中段拉伸） */
  plinth?: string
  state: CoreState
  /** 这个状态有没有主操作 */
  clickable: boolean
  busy: boolean
  /** 读屏 / 悬停提示：这一下会做什么 */
  label: string
  /** 托台第一行：模式名 */
  mode: string
  /** 托台第二行：状态 */
  status: string
  /** 点亮环进度 0–1；null = 不点亮（ready 态整圈亮） */
  progress?: number | null
}>()
const emit = defineEmits<{ activate: [] }>()

const canClick = computed(() => !props.busy && props.clickable)
const emblemSrc = computed(() =>
  props.state === 'ready' ? props.ready || props.emblem : props.emblem
)
/** 匹配中按已排 / 预计，确认框按自动接受倒计时；可接受但没倒计时 = 整圈亮 */
const litProgress = computed(() => {
  if (typeof props.progress === 'number') return Math.max(0, Math.min(1, props.progress))
  return props.state === 'ready' ? 1 : 0
})
const showLit = computed(() => !!props.ringLit && litProgress.value > 0)
const litStyle = computed(() => {
  const deg = (litProgress.value * 360).toFixed(1)
  const m = `conic-gradient(#000 0deg ${deg}deg, transparent ${deg}deg 360deg)`
  return litProgress.value >= 1 ? {} : { maskImage: m, WebkitMaskImage: m }
})
const wrapStyle = computed(() => ({
  left: `${props.box.x}px`,
  top: `${props.box.y}px`,
  width: `${props.box.w}px`,
  '--core': `${props.box.w}px`
}))
const plinthStyle = computed(() =>
  props.plinth ? { borderImageSource: `url("${props.plinth}")` } : {}
)
const hide = (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden')
</script>

<style scoped>
.core-wrap {
  position: absolute;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.core {
  position: relative;
  width: var(--core);
  height: var(--core);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
  transition:
    filter 0.2s,
    transform 0.2s;
}
.core:disabled {
  cursor: default;
}
.core:not(:disabled):hover {
  filter: brightness(1.12);
}
.core:not(:disabled):active {
  transform: scale(0.98);
}
.core:focus-visible {
  outline: 2px solid var(--rg-accent2);
  outline-offset: 4px;
}
.core.is-off,
.core.is-busy {
  filter: saturate(0.6) brightness(0.8);
}
/* 1.6.97：不可点的状态（选人 / 对局中 / 等房主…）：光环停转，emblem 半透明，和待命区分开 */
.core.is-locked .core__ring {
  animation-play-state: paused;
}
.core.is-locked:not(.is-ready) .core__emblem {
  opacity: 0.75;
}
.core img,
.core__glow {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.core__glow {
  inset: -12%;
  width: auto;
  height: auto;
  border-radius: 50%;
  background: radial-gradient(circle, var(--rg-accent) 0, transparent 62%);
  opacity: 0.3;
  transition: opacity 0.3s;
}
.is-queue .core__glow {
  animation: glow 2.4s ease-in-out infinite;
}
.is-ready .core__glow {
  opacity: 0.6;
  animation: glow 1.6s ease-in-out infinite;
}
/* 1.6.95：可接受时一圈扩散环，只动 transform/opacity */
.core__ripple {
  position: absolute;
  inset: 4%;
  border-radius: 50%;
  border: 2px solid var(--rg-accent2);
  pointer-events: none;
  opacity: 0;
  will-change: transform, opacity;
  animation: ripple 1.6s ease-out infinite;
}
.core__ring {
  animation: spin 48s linear infinite;
}
.is-queue .core__ring {
  animation-duration: 14s;
}
.core .core__emblem {
  inset: 22%;
  width: 56%;
  height: 56%;
}
.is-ready .core__emblem {
  animation: pulse 1.6s ease-in-out infinite;
}
/* 点亮环和底下的光环要像素对齐：点亮时光环停转，进度本身就是动效 */
.core.has-lit .core__ring {
  animation: none;
}
.core__lit {
  pointer-events: none;
  transition: opacity 0.3s;
}
/* 1.6.97：托台（异形，画师图 3 段拼接：左右端各 80px，中段拉伸；中间两行字都单行省略） */
.core__plinth {
  position: absolute;
  left: 50%;
  top: calc(var(--core) - 2px);
  transform: translateX(-50%);
  width: 480px;
  height: 64px;
  box-sizing: border-box;
  padding: 6px 96px 18px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  pointer-events: none;
}
.core__plinth.is-art {
  border-style: solid;
  border-width: 0 80px;
  border-image-slice: 0 160 fill;
  border-image-width: 0 80px;
  border-image-repeat: stretch;
  padding: 6px 4px 18px;
}
.core__mode,
.core__status {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: #efe6cf;
  text-shadow: 0 1px 3px #000;
}
.core__mode {
  font-size: 15px;
  line-height: 19px;
  font-weight: 600;
  letter-spacing: 2px;
}
.core__status {
  font-size: 12px;
  line-height: 16px;
  letter-spacing: 1px;
  color: #d9ccaa;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.07);
  }
}
@keyframes ripple {
  0% {
    opacity: 0.7;
    transform: scale(0.9);
  }
  100% {
    opacity: 0;
    transform: scale(1.35);
  }
}
@keyframes glow {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 0.6;
  }
}
@media (prefers-reduced-motion: reduce) {
  .core__ring,
  .is-queue .core__ring,
  .is-ready .core__emblem,
  .is-queue .core__glow,
  .is-ready .core__glow {
    animation: none;
  }
  .core__ripple {
    display: none;
  }
}
</style>
