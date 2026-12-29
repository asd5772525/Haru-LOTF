<template>
  <section>
    <!-- 模式令牌 -->
    <button
      v-for="(m, i) in modes"
      :key="m.key"
      class="token"
      :class="{ 'is-on': currentKey === m.key }"
      :style="modeOffset(i, modes.length)"
      :disabled="disabled"
      :title="inLobby ? `切换到${m.label}` : m.label"
      @click="emit('select', i)"
    >
      <span class="token__face"><img :src="regionIcon(m.region)" alt="" /></span>
      <small>{{ m.short }}</small>
    </button>
  </section>
</template>

<script setup lang="ts">
import type { ModesStyle } from '@shared/haru/hub-regions'

import { regionEmblem } from '@main-window/components/region/emblems'

const props = defineProps<{
  modes: { key: string; label: string; short: string; region: string }[]
  currentKey?: string
  /** 令牌排布：一排 / 弧形 / 阶梯 */
  layout: ModesStyle
  disabled: boolean
  inLobby: boolean
}>()
const emit = defineEmits<{ select: [index: number] }>()

// 1.6.68：快速开始 = 选模式（城邦徽记）+ 一个「开始」按钮；1.6.81 换成美术包徽记
const regionIcon = (r: string) => regionEmblem(r)

// 模式令牌：弧形 / 阶梯 时每个令牌的位移
const modeOffset = (i: number, n: number) => {
  const s = props.layout
  if (s === 'arc') {
    const t = n > 1 ? i / (n - 1) : 0.5
    return { transform: `translateY(${Math.round(-Math.sin(t * Math.PI) * 14)}px)` }
  }
  if (s === 'stairs') return { transform: `translateY(${Math.round((n - 1 - i) * 8 - 24)}px)` }
  return undefined
}
</script>

<style scoped>
.token {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: none;
  border: 0;
  color: var(--rg-ink);
  cursor: pointer;
  padding: 0;
  transition: transform 0.2s;
}
.token:disabled {
  cursor: default;
  opacity: 0.55;
}
.token__face {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background:
    radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.25), transparent 50%),
    color-mix(in srgb, var(--rg-panel) 90%, var(--rg-accent2));
  border: 2px solid color-mix(in srgb, var(--rg-accent2) 60%, transparent);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.5);
  transition:
    box-shadow 0.2s,
    border-color 0.2s;
}
.token__face img {
  width: 30px;
  height: 30px;
  object-fit: contain;
  opacity: 0.85;
}
.token small {
  font-size: 12px;
  font-weight: 600;
  text-shadow: 0 1px 4px #000;
}
.token.is-on .token__face {
  border-color: var(--rg-accent);
  box-shadow:
    0 0 18px var(--rg-accent),
    0 6px 14px rgba(0, 0, 0, 0.5);
}
.token.is-on img {
  opacity: 1;
}
.token:not(:disabled):hover .token__face {
  border-color: var(--rg-accent);
}
.m-sandstone .token__face,
.m-wood .token__face {
  background:
    radial-gradient(circle at 35% 30%, #fff6, transparent 55%),
    linear-gradient(135deg, #e7b94a, #8a5a14);
}
.m-rust .token__face,
.m-brass .token__face {
  border-radius: 12px;
}
.m-marble .token__face {
  border-radius: 8px 8px 50% 50%;
}
.m-chitin .token__face {
  border-radius: 50% 50% 46% 46% / 60% 60% 40% 40%;
}
</style>
