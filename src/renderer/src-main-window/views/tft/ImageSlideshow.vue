<template>
  <Teleport to="body">
    <Transition name="la-fade">
      <div
        v-if="show && images.length"
        ref="el"
        class="viewer"
        tabindex="0"
        @click.self="close"
        @keydown="onKey"
        @wheel.prevent="onWheel"
      >
        <div class="viewer__stage" :class="{ 'is-zoomed': zoom > 1 }" @click.self="close">
          <Transition name="la-slide" mode="out-in">
            <img
              :key="index"
              :src="images[index]"
              class="viewer__img"
              :style="zoom > 1 ? { maxWidth: 'none', maxHeight: 'none', width: `${zoom * 92}vw` } : {}"
              @click="toggleZoom"
            />
          </Transition>
        </div>
        <button v-if="images.length > 1" class="viewer__nav viewer__nav--l" @click="step(-1)">‹</button>
        <button v-if="images.length > 1" class="viewer__nav viewer__nav--r" @click="step(1)">›</button>
        <div class="viewer__bar">
          <span class="viewer__title" :title="title">{{ title }}</span>
          <span class="la-meta shrink-0">{{ index + 1 }} / {{ images.length }}</span>
          <NButton size="tiny" secondary :disabled="zoom <= 1" @click="setZoom(zoom - 1)">缩小</NButton>
          <NButton size="tiny" secondary :disabled="zoom >= 4" @click="setZoom(zoom + 1)">放大</NButton>
          <NButton v-if="images.length > 1" size="tiny" secondary @click="toggleAuto">{{
            autoTimer ? '暂停' : '自动播放'
          }}</NButton>
          <slot name="actions" />
          <NButton size="tiny" quaternary @click="close">关闭（Esc）</NButton>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { NButton } from 'naive-ui'
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

/** 全屏看阵容图：← → 翻页、Esc 关闭、点图 / 滚轮缩放、自动播放 */
const props = withDefaults(
  defineProps<{ images: string[]; title?: string; start?: number }>(),
  { title: '', start: 0 }
)
const show = defineModel<boolean>('show', { default: false })

const el = ref<HTMLElement | null>(null)
const index = ref(0)
const zoom = ref(1)
const autoTimer = ref<number | null>(null)

const stopAuto = () => {
  if (autoTimer.value) window.clearInterval(autoTimer.value)
  autoTimer.value = null
}
const close = () => {
  show.value = false
}
const step = (d: number) => {
  const n = props.images.length
  if (!n) return
  index.value = (index.value + d + n) % n
  zoom.value = 1
}
const setZoom = (z: number) => (zoom.value = Math.min(4, Math.max(1, z)))
const toggleZoom = () => setZoom(zoom.value > 1 ? 1 : 2)
const toggleAuto = () => {
  if (autoTimer.value) stopAuto()
  else autoTimer.value = window.setInterval(() => step(1), 3000)
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'Escape') close()
  else if (e.key === '+' || e.key === '=') setZoom(zoom.value + 1)
  else if (e.key === '-') setZoom(zoom.value - 1)
}
const onWheel = (e: WheelEvent) => {
  if (e.ctrlKey || zoom.value === 1) setZoom(zoom.value + (e.deltaY < 0 ? 1 : -1))
  else (e.currentTarget as HTMLElement).querySelector('.viewer__stage')?.scrollBy(e.deltaX, e.deltaY)
}

watch(show, async (v) => {
  if (!v) {
    stopAuto()
    return
  }
  index.value = Math.min(Math.max(0, props.start), Math.max(0, props.images.length - 1))
  zoom.value = 1
  await nextTick()
  el.value?.focus()
})
onBeforeUnmount(stopAuto)
</script>

<style scoped>
.viewer {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(5, 5, 8, 0.94);
  outline: none;
}
.viewer__stage {
  max-width: 100vw;
  max-height: calc(100vh - 70px);
  display: flex;
  align-items: center;
  justify-content: center;
}
.viewer__stage.is-zoomed {
  overflow: auto;
  align-items: flex-start;
  justify-content: flex-start;
  width: 100vw;
  height: calc(100vh - 70px);
}
.viewer__img {
  max-width: 92vw;
  max-height: calc(100vh - 110px);
  border-radius: 8px;
  cursor: zoom-in;
  box-shadow:
    0 0 0 1px rgba(200, 170, 110, 0.3),
    0 20px 60px rgba(0, 0, 0, 0.6);
}
.viewer__stage.is-zoomed .viewer__img {
  cursor: zoom-out;
}
.viewer__nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 64px;
  border-radius: 10px;
  border: 1px solid rgba(200, 170, 110, 0.3);
  background: rgba(16, 15, 13, 0.7);
  color: #f4dc8c;
  font-size: 30px;
  cursor: pointer;
}
.viewer__nav--l {
  left: 16px;
}
.viewer__nav--r {
  right: 16px;
}
.viewer__bar {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 32px);
  font-size: 13px;
  white-space: nowrap;
}
.viewer__title {
  min-width: 0;
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 700;
}
</style>
