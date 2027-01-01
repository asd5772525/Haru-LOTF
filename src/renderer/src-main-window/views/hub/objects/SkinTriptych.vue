<template>
  <!-- 1.6.84：当前英雄的 3 款已拥有皮肤，一样大，装在画师的 skin-frame 里；
       正在用的那款：光晕 + seal 印。图 = 加载图（竖版），人物整身居中 -->
  <div class="tri" :style="{ left: `${x}px`, top: `${y}px` }">
    <div class="row" :style="{ gap: `${gap}px` }">
      <button
        v-for="(s, i) in cells"
        :key="s ? s.id : `e${i}`"
        type="button"
        class="sk"
        :class="{ on: s?.on, empty: !s }"
        :style="{ width: `${w}px` }"
        :disabled="!s"
        :title="s ? s.name : ''"
        @click="s && emit('pick', s.id)"
      >
        <span class="frw" :style="{ height: `${h}px` }">
          <i class="art" :style="[artBox, bg(s?.art)]" />
          <img
            v-if="obj['skin-frame']"
            class="fr"
            :src="obj['skin-frame']"
            alt=""
            draggable="false"
            decoding="async"
          />
          <img
            v-if="s?.on && obj.seal"
            class="seal"
            :src="obj.seal"
            alt="使用中"
            draggable="false"
            decoding="async"
          />
        </span>
        <b class="t1 serif sh nm">{{ s ? s.name : '—' }}</b>
        <u class="t1 sh tr">{{ s ? (s.on ? `${s.tier} · 使用中` : s.tier) : '' }}</u>
      </button>
    </div>
    <div class="cap sh t1">{{ head }} · {{ hint }}</div>
  </div>
</template>

<script setup lang="ts">
import { skinArtBox } from '@shared/haru/hub-regions/skin-frame-window'
import { computed } from 'vue'

import type { StageSkin } from './types'

const props = defineProps<{
  x: number
  y: number
  w: number
  h: number
  gap: number
  skins: StageSkin[]
  total: number
  canApply: boolean
  champ: string
  /** 说明前缀（诺克萨斯：战甲） */
  word?: string
  obj: Record<string, string>
  /** 1.6.100：城邦 key，原画按该城邦框的透明窗口铺 */
  regionKey?: string
}>()
const emit = defineEmits<{ pick: [id: number] }>()

const artBox = computed(() => skinArtBox(props.regionKey))
const bg = (u?: string) => (u ? { backgroundImage: `url("${u}")` } : undefined)
const cells = computed<(StageSkin | null)[]>(() => [0, 1, 2].map((i) => props.skins[i] ?? null))
const hint = computed(() => {
  if (!props.skins.length) return '拿到英雄后显示'
  const n = Math.max(props.total, props.skins.length)
  return `已拥有 ${n} 款 · ${props.canApply ? '点击切换' : '选人时点击切换'}`
})
const head = computed(() => `${props.word ?? '皮肤'} · ${props.champ || '当前英雄'}`)
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.tri {
  position: absolute;
  z-index: 6;
}
.row {
  display: flex;
  align-items: flex-start;
}
.sk {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
}
.sk:disabled {
  cursor: default;
}
.frw {
  position: relative;
  display: block;
  width: 100%;
  transition:
    filter 0.2s,
    transform 0.2s;
  filter: drop-shadow(0 8px 12px rgba(0, 0, 0, 0.55));
}
.sk:not(:disabled):hover .frw {
  transform: translateY(-3px);
}
/* 1.6.100：位置按各城邦框的透明窗口（skin-frame-window.ts），整身居中、偏上 */
.art {
  position: absolute;
  background: color-mix(in srgb, var(--rg-accent) 18%, #050608) 50% 18% / cover no-repeat;
}
.fr {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.seal {
  position: absolute;
  right: -6px;
  bottom: 8px;
  width: 30px;
  height: 30px;
  transform: rotate(-8deg);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.7));
}
.sk:not(.on) .art {
  filter: saturate(0.75) brightness(0.8);
}
.sk.on .frw {
  filter: drop-shadow(0 0 2px var(--rg-accent)) drop-shadow(0 0 12px var(--rg-accent))
    drop-shadow(0 8px 12px rgba(0, 0, 0, 0.5));
}
.empty .art {
  background-image: radial-gradient(
    circle at 50% 38%,
    color-mix(in srgb, var(--rg-accent) 30%, transparent),
    transparent 60%
  );
}
.nm {
  margin-top: 5px;
  font-size: 12.5px;
  color: #fbf3e4;
}
.tr {
  font-size: 10.5px;
  color: var(--rg-accent2);
  opacity: 0.9;
}
.cap {
  margin-top: 6px;
  font-size: 11.5px;
  color: #efe4d2;
  opacity: 0.85;
  max-width: 330px;
}
</style>
