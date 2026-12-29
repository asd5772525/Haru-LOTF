<template>
  <section>
    <!-- 匹配之门 -->
    <img :src="arch" class="gate__arch" alt="" draggable="false" />
    <div class="gate__portal">
      <svg viewBox="0 0 100 100" class="gate__ring">
        <circle cx="50" cy="50" r="45" class="gate__track" />
        <circle
          cx="50"
          cy="50"
          r="45"
          class="gate__fill"
          :style="{ strokeDashoffset: `${(1 - progress) * 282.7}` }"
        />
      </svg>
      <div class="gate__swirl" />
    </div>
    <!-- 1.6.71：点门里的光环开始 / 取消（去掉下面的方按钮） -->
    <button class="gate__hit" :disabled="disabled" :title="hitTitle" @click="emit('play')">
      <b :class="{ 'is-long': word.length > 3 }">{{ word }}</b>
      <small v-if="sub">{{ sub }}</small>
    </button>
    <div class="gate__plate">
      <b v-if="status.timer" class="gate__timer">{{ status.timer }}</b>
      <b v-else class="gate__title">{{ status.title }}</b>
      <span class="gate__label">{{
        status.timer ? status.label : status.label === 'STANDBY' ? '' : status.label
      }}</span>
      <small v-if="status.sub" class="gate__sub">{{ status.sub }}</small>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  /** 拱门图 */
  arch: string
  /** 光环进度 0..1 */
  progress: number
  /** 光环大字（出征 / 撤军 / 接受……）和小字 */
  word: string
  sub: string
  hitTitle?: string
  disabled: boolean
  status: { timer?: string | null; title: string; label: string; sub?: string | null }
}>()
const emit = defineEmits<{ play: [] }>()
</script>

<style scoped>
.gate__arch {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.6));
  z-index: 1;
}
.gate__portal {
  position: absolute;
  left: 50%;
  top: 56%;
  width: 46%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  z-index: 2;
  mix-blend-mode: screen;
  pointer-events: none;
}
.gate__ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}
.gate__track {
  fill: none;
  stroke: rgba(255, 255, 255, 0.1);
  stroke-width: 3;
}
.gate__fill {
  fill: none;
  stroke: var(--rg-accent);
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 282.7;
  filter: drop-shadow(0 0 4px var(--rg-accent));
  transition: stroke-dashoffset 1s linear;
}
.gate__swirl {
  position: absolute;
  inset: 9%;
  border-radius: 50%;
  background:
    conic-gradient(
      from 0deg,
      transparent,
      color-mix(in srgb, var(--rg-accent) 70%, transparent),
      transparent 40%,
      color-mix(in srgb, var(--rg-accent2) 40%, transparent),
      transparent 75%
    ),
    radial-gradient(circle, color-mix(in srgb, var(--rg-accent) 40%, transparent), transparent 70%);
  filter: blur(3px);
  opacity: 0.35;
  animation: spin 14s linear infinite;
}
.gate.is-live .gate__swirl {
  opacity: 0.95;
  animation-duration: 4s;
}
.gate.is-off .gate__swirl {
  opacity: 0.15;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.gate__hit {
  position: absolute;
  left: 50%;
  top: 56%;
  width: 40%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  z-index: 4;
  border: 0;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 0, 0, 0.28), transparent 70%);
  color: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  text-shadow:
    0 0 12px var(--rg-accent),
    0 2px 6px rgba(0, 0, 0, 0.9);
  transition:
    transform 0.2s,
    box-shadow 0.3s,
    background 0.3s;
}
.gate__hit b {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.22em;
  padding-left: 0.22em;
  white-space: nowrap;
}
/* 1.6.75：四个字以上缩小，不再折成两行 */
.gate__hit b.is-long {
  font-size: 17px;
  letter-spacing: 0.08em;
  padding-left: 0.08em;
}
.gate__hit small {
  max-width: 86%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  opacity: 0.85;
  letter-spacing: 0.05em;
}
.gate__hit:hover:not(:disabled) {
  transform: translate(-50%, -50%) scale(1.04);
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--rg-accent) 30%, transparent),
    transparent 70%
  );
  box-shadow: 0 0 40px color-mix(in srgb, var(--rg-accent) 55%, transparent);
}
.gate__hit:active:not(:disabled) {
  transform: translate(-50%, -50%) scale(0.98);
}
.gate__hit:disabled {
  cursor: default;
  opacity: 0.6;
}
.gate:has(.gate__hit:hover:not(:disabled)) .gate__swirl {
  opacity: 1;
  animation-duration: 3s;
}
.gate__plate {
  position: absolute;
  left: 50%;
  top: 6%;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 170px;
  padding: 6px 16px;
  background: color-mix(in srgb, var(--rg-panel) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 55%, transparent);
  border-radius: 4px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
}
.gate__timer,
.gate__title {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 0.06em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.gate__title {
  font-size: 22px;
}
.gate__label {
  font-size: 12px;
  color: var(--rg-accent2);
}
.gate__sub {
  font-size: 11px;
  opacity: 0.7;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
