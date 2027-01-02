<template>
  <!-- 1.6.42：云顶用设计 B（TftOverlayB.vue）；大乱斗推荐海克斯沿用原样式 -->
  <TftOverlayB v-if="!aram && !bench" />
  <div v-else ref="ovEl" class="ov" :class="{ 'is-through': s.settings.clickThrough, 'is-bench': !!bench }">
    <!-- 1.6.46：大乱斗选人：我的英雄 + 替补席按掌盟胜率排序 -->
    <template v-if="bench">
      <div class="ov-head">
        <span class="ov-name">选人 · 替补席胜率</span>
        <span class="ov-spacer" />
        <span class="ov-actions" @mouseenter="hoverControls(true)" @mouseleave="hoverControls(false)">
          <button
            class="ov-btn"
            :class="{ 'is-active': s.settings.clickThrough }"
            :title="s.settings.clickThrough ? '点一下关闭鼠标穿透' : '开启鼠标穿透（点击会落到游戏里，按钮仍可点）'"
            @click="toggleThrough"
          >
            {{ s.settings.clickThrough ? '穿透中' : '穿透' }}
          </button>
          <button class="ov-btn" title="隐藏（Alt+Shift+T 可再打开）" @click="wm.tftOverlayWindow.hide()">✕</button>
        </span>
      </div>
      <div class="ova-body">
        <div v-for="(r, i) in bench.rows" :key="r.championId" class="ovb-row" :class="{ 'is-mine': r.mine }">
          <span class="ovb-no">{{ i + 1 }}</span>
          <img v-if="r.icon" class="ovb-icon" :src="r.icon" draggable="false" />
          <span v-else class="ovb-icon" />
          <b class="ovb-name">{{ r.name }}</b>
          <span v-if="r.mine" class="ovb-mine">当前</span>
          <span class="ov-spacer" />
          <span v-if="r.tier" class="ovb-tier" :class="`is-${r.tier}`">{{ r.tier }}</span>
          <span class="ovb-wr" :class="{ good: (r.winRate ?? 0) >= 0.53, bad: r.winRate !== null && r.winRate < 0.47 }">
            {{ r.winRate === null ? '—' : `${(r.winRate * 100).toFixed(1)}%` }}
          </span>
        </div>
        <div v-if="!bench.rows.length" class="ovb-empty">替补席是空的</div>
      </div>
      <div class="ov-foot">
        掌盟胜率{{ bench.statDate ? ` · ${bench.statDate}` : '' }}{{
          bench.total > bench.rows.length ? ` · 前 ${bench.rows.length}/${bench.total}` : ''
        }}
      </div>
    </template>
    <template v-else-if="aram">
      <div class="ov-head">
        <img v-if="aram.championIcon" class="ova-champ" :src="aram.championIcon" draggable="false" />
        <span class="ov-name">{{ aram.championName }} · 推荐海克斯</span>
        <span class="ov-spacer" />
        <span class="ov-actions" @mouseenter="hoverControls(true)" @mouseleave="hoverControls(false)">
          <button
            class="ov-btn"
            :class="{ 'is-active': s.settings.clickThrough }"
            :title="s.settings.clickThrough ? '点一下关闭鼠标穿透' : '开启鼠标穿透（点击会落到游戏里，按钮仍可点）'"
            @click="toggleThrough"
          >
            {{ s.settings.clickThrough ? '穿透中' : '穿透' }}
          </button>
          <button class="ov-btn" title="隐藏（Alt+Shift+T 可再打开）" @click="wm.tftOverlayWindow.hide()">✕</button>
        </span>
      </div>
      <div class="ova-body">
        <section v-for="g in aram.groups" :key="g.rarity" class="ova-group" :class="`is-${g.rarity}`">
          <div class="ov-sec-title">{{ g.label }}</div>
          <div v-for="a in g.items" :key="a.id" class="ova-row">
            <span class="ova-tier" :class="`t${Math.min(a.tier, 3)}`">{{ a.tierLetter }}</span>
            <img v-if="a.icon" class="ova-icon" :src="a.icon" draggable="false" />
            <span v-else class="ova-icon ova-icon--empty" />
            <div class="ova-text">
              <b>{{ a.name }}</b>
              <small>{{ a.reason }}</small>
            </div>
          </div>
        </section>
      </div>
      <div class="ov-foot">
        国服掌盟海克斯大乱斗{{ aram.statDate ? ` · ${aram.statDate}` : '' }}
        · 只显示，不点击游戏 · Alt+Shift+T 开关
      </div>
    </template>

    <!-- 右下角拖动调整大小（透明窗口不能拖边框） -->
    <div
      class="ov-grip"
      title="拖动调整小窗大小"
      @mouseenter="hoverControls(true)"
      @mouseleave="hoverControls(false)"
      @pointerdown="startResize"
    />
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import TftOverlayB from './TftOverlayB.vue'

const s = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)
/** 1.6.38：有大乱斗海克斯快照时显示海克斯 */
const aram = computed(() => s.settings.aramAugments)
/** 1.6.46：大乱斗选人替补席胜率（优先） */
const bench = computed(() => s.settings.aramBench)

// 1.6.53：替补席模式窗口贴合内容高度（之前沿用云顶展开的高窗，下面透出别的窗口，看着串版）
const ovEl = ref<HTMLElement | null>(null)
let benchRo: ResizeObserver | null = null
const fitBenchNow = () => {
  const el = ovEl.value
  if (!el || !bench.value) return
  void wm.tftOverlayWindow.fitBench(Math.ceil(el.scrollHeight) + 2)
}
watch(
  () => !!bench.value,
  async (on, was) => {
    benchRo?.disconnect()
    benchRo = null
    if (on) {
      await nextTick()
      fitBenchNow()
      if (ovEl.value) {
        benchRo = new ResizeObserver(() => fitBenchNow())
        benchRo.observe(ovEl.value)
      }
    } else if (was) {
      void wm.tftOverlayWindow.fitBench(null)
    }
  },
  { immediate: true }
)
watch(() => bench.value?.rows.length, () => nextTick(fitBenchNow))
onBeforeUnmount(() => benchRo?.disconnect())

const toggleThrough = () => wm.tftOverlayWindow.setClickThrough(!s.settings.clickThrough)

// 穿透模式下，鼠标移到按钮 / 把手上临时接收点击（否则关不掉穿透）
let hovering = false
let resizing = false
const hoverControls = (v: boolean) => {
  if (resizing && !v) return
  hovering = v
  void wm.tftOverlayWindow.setHoverControls(v)
}

// 右下角把手调整大小
let start = { x: 0, y: 0, w: 0, h: 0 }
let raf = 0
const startResize = (e: PointerEvent) => {
  resizing = true
  start = { x: e.screenX, y: e.screenY, w: window.innerWidth, h: window.innerHeight }
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  const move = (ev: PointerEvent) => {
    const w = start.w + ev.screenX - start.x
    const h = start.h + ev.screenY - start.y
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => void wm.tftOverlayWindow.resizeTo(w, h))
  }
  const up = (ev: PointerEvent) => {
    resizing = false
    el.releasePointerCapture(ev.pointerId)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    if (!hovering) hoverControls(false)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
}
</script>

<style>
/* 1.6.104：云顶小窗没有引入主题 CSS，这里补上金色变量（和主窗口 --la-gold 同值） */
:root {
  --la-gold: #c8aa6e;
}
.ov.is-bench {
  height: auto;
  max-height: 100%;
  background: rgba(13, 13, 15, 0.97);
}
.ov.is-bench .ova-body {
  flex: 0 1 auto;
  padding: 2px 6px 4px;
}
.ovb-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 4px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 18px;
}
.ovb-row.is-mine {
  background: rgba(200, 170, 110, 0.14);
  outline: 1px solid rgba(200, 170, 110, 0.45);
}
.ovb-no {
  width: 14px;
  text-align: right;
  opacity: 0.55;
  font-size: 11px;
}
.ovb-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.08);
}
.ovb-name {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ovb-mine {
  font-size: 10.5px;
  padding: 0 4px;
  border-radius: 3px;
  color: #1a1408;
  background: var(--la-gold);
}
.ovb-tier {
  font-size: 11px;
  font-weight: 700;
  padding: 0 4px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.1);
}
.ovb-tier.is-T1 {
  color: #ff8a65;
}
.ovb-tier.is-T2 {
  color: #f0c75e;
}
.ovb-tier.is-T3 {
  color: #c9d3dc;
}
.ovb-tier.is-T4,
.ovb-tier.is-T5 {
  opacity: 0.6;
}
.ovb-wr {
  width: 46px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ovb-wr.good {
  color: #6fdc8c;
}
.ovb-wr.bad {
  color: #ff7a7a;
}
.ovb-empty {
  opacity: 0.6;
  padding: 8px 0;
  text-align: center;
}
.ova-champ {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid rgba(200, 170, 110, 0.6);
  margin-right: 6px;
}
.ova-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 10px 6px;
}
.ova-group + .ova-group {
  margin-top: 6px;
}
.ova-group.is-kPrismatic .ov-sec-title {
  color: #e7b6ff;
}
.ova-group.is-kGold .ov-sec-title {
  color: #f0c75e;
}
.ova-group.is-kSilver .ov-sec-title {
  color: #c9d3dc;
}
.ova-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
}
.ova-tier {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 800;
  color: #111;
  background: #9aa4af;
}
.ova-tier.t0 {
  background: #ffb93b;
}
.ova-tier.t1 {
  background: #c440da;
  color: #fff;
}
.ova-tier.t2 {
  background: #0b8bd6;
  color: #fff;
}
.ova-icon {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
}
.ova-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.ova-text b {
  font-size: 13px;
  color: #ece6d6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ova-text small {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.7);
}
html,
body,
#app {
  margin: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
  font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif;
  user-select: none;
}
.ov {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 10px;
  border: 1px solid rgba(200, 170, 110, 0.35);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01)),
    rgba(11, 11, 13, 0.82);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
  color: #ece6d6;
  overflow: hidden;
}
.ov.is-through {
  border-style: dashed;
}
.ov-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px 4px 8px;
  font-size: 12px;
  border-bottom: 1px solid rgba(200, 170, 110, 0.18);
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.12), rgba(200, 170, 110, 0.03));
  -webkit-app-region: drag;
}
.ov-q {
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 800;
  color: #1a1405;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.ov-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 700;
}
.ov-tempo {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  border: 1px solid rgba(233, 207, 127, 0.6);
  color: #ecd8a8;
}
.ov-spacer {
  flex: 1;
}
.ov-btn {
  -webkit-app-region: no-drag;
  flex-shrink: 0;
  padding: 1px 6px;
  border: 1px solid rgba(200, 170, 110, 0.35);
  border-radius: 6px;
  font-size: 11px;
  color: #e9d39a;
  background: transparent;
  cursor: pointer;
}
.ov-actions {
  -webkit-app-region: no-drag;
  display: flex;
  flex-shrink: 0;
  gap: 4px;
}
.ov-btn.is-active {
  border-color: rgba(127, 224, 184, 0.8);
  color: #7fe0b8;
}
.ov-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.ov-cycle-toast {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  max-width: calc(100vw - 24px);
  padding: 10px 16px;
  border-radius: 10px;
  background: rgba(16, 15, 13, 0.95);
  border: 1px solid rgba(200, 170, 110, 0.5);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
  pointer-events: none;
  text-align: center;
}
.ov-cycle-toast b {
  max-width: 100%;
  font-size: 15px;
  color: #f4dc8c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ov-cycle-toast small {
  font-size: 11px;
  color: #8c8778;
  white-space: nowrap;
}
.ov-toast-enter-active,
.ov-toast-leave-active {
  transition: opacity 0.15s;
}
.ov-toast-enter-from,
.ov-toast-leave-to {
  opacity: 0;
}
.ov-hint {
  padding: 5px 8px;
  font-size: 11.5px;
  line-height: 1.5;
  color: #1a1408;
  background: #e9cf7f;
}
.ov-grip {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
  background: linear-gradient(
    135deg,
    transparent 0 55%,
    rgba(233, 207, 127, 0.75) 55% 62%,
    transparent 62% 72%,
    rgba(233, 207, 127, 0.75) 72% 79%,
    transparent 79%
  );
  z-index: 5;
}
.ov-btn:hover {
  background: rgba(200, 170, 110, 0.12);
}
.ov-btn:focus-visible {
  outline: 1px solid var(--la-gold);
}
.ov-mode-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.ov-mode-enter-active,
.ov-mode-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}
.ov-mode-enter-from,
.ov-mode-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
.ov-detail {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ov-detail::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.ov-detail::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: rgba(233, 207, 127, 0.35);
}
.ov-image {
  flex-shrink: 0;
  width: 100%;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.ov-sec {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ov-sec-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #e9cf7f;
}
.ov-stage {
  padding: 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(200, 170, 110, 0.16);
}
.ov-stage-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 11px;
  color: rgba(241, 233, 210, 0.75);
}
.ov-stage-head b {
  color: #f1e9d2;
  font-size: 12px;
}
.ov-stage-diff {
  margin-left: auto;
  color: #7fe0b8;
}
.ov-stage-heroes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.ov-mini {
  width: 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 10px;
  opacity: 0.72;
  transition: opacity 0.15s;
}
.ov-mini img {
  width: 30px;
  height: 30px;
  border: 2px solid #666;
  border-radius: 5px;
  object-fit: cover;
}
.ov-mini span {
  max-width: 40px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ov-mini.is-new {
  opacity: 1;
}
.ov-mini.is-new img {
  box-shadow: 0 0 6px 1px rgba(127, 224, 184, 0.85);
}
.ov-mini.is-carry span {
  color: #ecd8a8;
}
.ov-stage-out {
  margin-top: 4px;
  font-size: 10.5px;
  color: rgba(255, 150, 150, 0.85);
}
.ov-tip {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: rgba(241, 233, 210, 0.88);
  user-select: text;
}
.ov-grid--flat {
  flex: none !important;
  padding: 0 !important;
  overflow: visible !important;
}
.ov-grid {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 6px 4px;
  padding: 8px;
  overflow: auto;
}
.ov-hero {
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
/* 1.6.35 角标规则：头像中心不压东西；费用 = 边框色 + 右下挂角数字（一半在框外） */
.ov-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  margin: 2px 0 3px;
  border-radius: 6px;
  background: #000;
  box-shadow: 0 0 0 2px var(--cc, #666);
}
.ov-hero.is-carry .ov-avatar {
  width: 44px;
  height: 44px;
  box-shadow:
    0 0 0 2px var(--cc, #666),
    0 0 8px 2px rgba(240, 200, 80, 0.75);
}
.ov-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
  display: block;
}
.ov-cost {
  position: absolute;
  right: -5px;
  bottom: -5px;
  width: 13px;
  height: 13px;
  border-radius: 4px;
  font-size: 9.5px;
  line-height: 13px;
  font-weight: 800;
  text-align: center;
  color: #fff;
  background: rgba(12, 12, 14, 0.72);
  box-shadow: 0 0 0 1px var(--cc, #666);
  z-index: 1;
}
.ov-hero-name {
  margin-top: 2px;
  max-width: 52px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 11px;
}
.ov-items {
  display: flex;
  gap: 1px;
  margin-top: 1px;
}
.ov-items img {
  width: 14px;
  height: 14px;
  border-radius: 2px;
}
.ov-empty {
  flex: 1;
  padding: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: #d9d2bf;
}
.ov-foot {
  padding: 3px 8px 5px;
  font-size: 10px;
  line-height: 1.4;
  color: #a8a18c;
  border-top: 1px solid rgba(200, 170, 110, 0.18);
}
</style>
