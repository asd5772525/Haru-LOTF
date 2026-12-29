<template>
  <div class="haru-toasts">
    <TransitionGroup name="haru-toast">
      <div
        v-for="t in toastState.list"
        :key="t.id"
        class="haru-toast"
        :class="[`is-${t.kind}`, { 'is-click': !!t.onClick }]"
        @click="onClick(t)"
      >
        <i class="haru-toast__ico">{{ ICONS[t.kind] }}</i>
        <div class="haru-toast__body">
          <b>{{ t.title }}</b>
          <small v-if="t.sub">{{ t.sub }}</small>
          <div class="haru-toast__bar"><i :style="{ animationDuration: `${t.duration}ms` }" /></div>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { type HaruToast, dismissToast, toastState } from './toast'

const ICONS = { success: '✓', info: '↻', error: '!' } as const

const onClick = (t: HaruToast) => {
  t.onClick?.()
  dismissToast(t.id)
}
</script>

<style scoped>
.haru-toasts {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 9000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}
.haru-toast {
  --c: #e8b64a;
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 320px;
  max-width: calc(100vw - 32px);
  padding: 11px 14px;
  border-radius: 10px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)),
    rgba(20, 19, 16, 0.98);
  border: 1px solid rgba(200, 170, 110, 0.22);
  border-left: 3px solid var(--c);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  color: #ece6d6;
  font-size: 13px;
}
.haru-toast.is-success {
  --c: #4fd1a5;
}
.haru-toast.is-error {
  --c: #e85a5a;
}
.haru-toast.is-click {
  cursor: pointer;
}
.haru-toast.is-click:hover {
  border-color: rgba(200, 170, 110, 0.45);
}
.haru-toast__ico {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-style: normal;
  font-size: 12px;
  font-weight: 900;
  background: var(--c);
  color: #1a1408;
}
.haru-toast__body {
  flex: 1;
  min-width: 0;
}
.haru-toast__body b {
  display: block;
  margin-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.haru-toast__body small {
  display: block;
  color: #a39d8a;
  font-size: 11.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.haru-toast__bar {
  height: 2px;
  margin-top: 7px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.haru-toast__bar i {
  display: block;
  height: 100%;
  background: var(--c);
  animation: haru-toast-bar linear forwards;
}
@keyframes haru-toast-bar {
  from {
    width: 100%;
  }
  to {
    width: 0;
  }
}
.haru-toast-enter-active,
.haru-toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.haru-toast-enter-from,
.haru-toast-leave-to {
  opacity: 0;
  transform: translateX(16px);
}
</style>
