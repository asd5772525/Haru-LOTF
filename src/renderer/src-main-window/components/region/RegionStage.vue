<template>
  <!-- 1.6.73：把页面放进当前城邦的场景里（背景主图、配色、面板材质），和指挥台同一个城邦 -->
  <div class="rs" :class="[`m-${theme.material}`, `r-${theme.key}`]" :style="vars">
    <div class="rs__bg" aria-hidden="true">
      <div class="rs__sky" />
      <img v-if="mainUrl" class="rs__main" :src="mainUrl" alt="" draggable="false" />
      <img v-if="crestUrl" class="rs__crest" :src="crestUrl" alt="" draggable="false" />
      <div class="rs__shade" />
    </div>
    <div class="rs__body">
      <slot :theme="theme" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { REGION_THEMES, pickRegion } from '@shared/haru/hub-regions'
import { computed } from 'vue'

import { hubRegionLast, hubRegionPref } from '@main-window/composables/haru-prefs'

import { regionEmblem } from './emblems'

const lcs = useLeagueClientStore()

const ASSETS = import.meta.glob('../../assets/hub/regions/*/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>

const regionKey = computed(() =>
  pickRegion({
    manual: hubRegionPref.value,
    championId: lcs.champSelect.currentChampion || 0,
    last: hubRegionLast.value,
    now: Date.now()
  })
)
const theme = computed(() => REGION_THEMES[regionKey.value])
const asset = (a: string) => ASSETS[`../../assets/hub/regions/${regionKey.value}/${a}.webp`] ?? ''
const mainUrl = computed(() => asset('main'))
const crestUrl = computed(() => regionEmblem(regionKey.value))

const vars = computed(() => {
  const p = theme.value.palette
  return {
    '--rg-accent': p.accent,
    '--rg-accent2': p.accent2,
    '--rg-panel': p.panel,
    '--rg-ink': p.ink,
    '--rg-sky1': p.sky[0],
    '--rg-sky2': p.sky[1],
    // 覆盖应用主题色，页面里的组件自动换成城邦配色
    '--la-gold-1': p.accent2,
    '--la-gold-2': p.accent2,
    '--la-gold-3': `color-mix(in srgb, ${p.accent2} 70%, #000)`,
    '--la-gold-border': `color-mix(in srgb, ${p.accent2} 22%, transparent)`,
    '--la-gold-glow': `color-mix(in srgb, ${p.accent} 32%, transparent)`,
    '--la-gold-soft': `color-mix(in srgb, ${p.accent2} 14%, transparent)`,
    '--la-gold-fill': `linear-gradient(180deg, ${p.accent2}, color-mix(in srgb, ${p.accent2} 60%, #000))`,
    '--la-teal': p.accent,
    '--la-teal-bg': `color-mix(in srgb, ${p.accent} 16%, transparent)`,
    '--la-line': `color-mix(in srgb, ${p.accent2} 22%, transparent)`,
    '--la-panel-2': p.panel
  }
})
</script>

<style scoped>
.rs {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--rg-ink);
}
.rs__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
.rs__sky {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      100% 60% at 70% 10%,
      color-mix(in srgb, var(--rg-accent) 16%, transparent),
      transparent 60%
    ),
    linear-gradient(180deg, var(--rg-sky1), var(--rg-sky2) 80%);
}
.rs__main {
  position: absolute;
  right: -6%;
  bottom: -4%;
  width: 72%;
  max-width: 1100px;
  opacity: 0.42;
  -webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 55%, transparent 100%);
  mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 55%, transparent 100%);
}
.rs__crest {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 360px;
  transform: translate(-50%, -50%);
  opacity: 0.06;
  filter: grayscale(0.3);
}
.rs__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(0, 0, 0, 0.55),
    rgba(0, 0, 0, 0.25) 55%,
    rgba(0, 0, 0, 0.1)
  );
}
.rs__body {
  position: relative;
  z-index: 1;
  height: 100%;
}

/* 面板材质：页面里常用的卡片 / 分组都套上城邦面板 */
.rs :deep(.settings-section-body),
.rs :deep(.la-card),
.rs :deep(.bp .card),
.rs :deep(.haru-card),
.rs :deep(.n-card) {
  /* 1.6.81：去毛玻璃，叠深色渐变代替模糊 */
  background:
    linear-gradient(180deg, rgba(6, 9, 15, 0.5), rgba(6, 9, 15, 0.62)),
    var(--rg-panel) !important;
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 30%, transparent);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--rg-accent2) 18%, transparent),
    0 10px 24px rgba(0, 0, 0, 0.35);
}
.m-iron :deep(.settings-section-body),
.m-sandstone :deep(.settings-section-body),
.m-rust :deep(.settings-section-body) {
  border-radius: 3px;
}
.m-jade :deep(.settings-section-body),
.m-meadow :deep(.settings-section-body),
.m-astral :deep(.settings-section-body),
.m-temple :deep(.settings-section-body) {
  border-radius: 14px;
}
.m-chitin :deep(.settings-section-body) {
  border-radius: 18px 6px 18px 6px;
}
.rs :deep(.haru-subnav) {
  background:
    linear-gradient(rgba(6, 9, 15, 0.55), rgba(6, 9, 15, 0.55)),
    color-mix(in srgb, var(--rg-panel) 92%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--rg-accent2) 30%, transparent);
}
.rs :deep(.haru-subnav__tab.is-on) {
  color: var(--rg-accent2);
  box-shadow: inset 0 -2px 0 var(--rg-accent);
}
</style>
