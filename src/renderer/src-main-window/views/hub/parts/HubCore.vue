<template>
  <!-- 1.6.82：中央核心（代替「开始匹配」按钮和传送门）：点一下 = 开始匹配 / 取消匹配 / 接受对局。
       拒绝不放在核心上。键盘：Tab 聚焦，Enter / 空格触发（原生 button） -->
  <div class="core-wrap" :style="wrapStyle">
    <button
      class="core"
      :class="[`is-${state}`, { 'is-busy': busy }]"
      type="button"
      :disabled="!clickable"
      :aria-label="label"
      :title="label"
      @click="emit('activate')"
    >
      <i class="core__glow" />
      <i v-if="state === 'ready'" class="core__ripple" />
      <img v-if="base" class="core__base" :src="base" alt="" draggable="false" @error="hide" />
      <img v-if="ring" class="core__ring" :src="ring" alt="" draggable="false" @error="hide" />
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
    <div class="core__status" role="status" aria-live="polite">{{ status }}</div>
  </div>
</template>

<script setup lang="ts">
import type { Box } from '@shared/haru/hub-regions'
import { computed } from 'vue'

/** idle = 可以开始；queue = 匹配中；ready = 找到对局待接受；game = 对局 / 选人中；off = 未连接 */
export type CoreState = 'idle' | 'queue' | 'ready' | 'game' | 'off'

const props = defineProps<{
  box: Box
  base: string
  ring: string
  emblem: string
  ready: string
  state: CoreState
  busy: boolean
  /** 读屏 / 悬停提示：这一下会做什么 */
  label: string
  /** 核心下面的一行状态 */
  status: string
}>()
const emit = defineEmits<{ activate: [] }>()

const clickable = computed(
  () =>
    !props.busy && (props.state === 'idle' || props.state === 'queue' || props.state === 'ready')
)
const emblemSrc = computed(() =>
  props.state === 'ready' ? props.ready || props.emblem : props.emblem
)
const wrapStyle = computed(() => ({
  left: `${props.box.x}px`,
  top: `${props.box.y}px`,
  width: `${props.box.w}px`,
  '--core': `${props.box.w}px`
}))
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
.core__status {
  position: absolute;
  left: 50%;
  top: calc(var(--core) + 6px);
  transform: translateX(-50%);
  width: 480px;
  text-align: center;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 12px;
  letter-spacing: 3px;
  color: #e6dcc4;
  text-shadow: 0 1px 4px #000;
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
