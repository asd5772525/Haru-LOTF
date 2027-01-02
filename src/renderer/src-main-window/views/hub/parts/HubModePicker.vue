<template>
  <!-- 1.6.110：没有房间时，把房间工具内置进城邦：核心两侧一左一右摆模式「铭牌」（尖头朝核心），
       托台下面一排四个分组「徽章」。不画矩形面板；铭牌 = 客户端同款暗底 + 金色细边，悬停换成海克斯青 + 城邦色。
       组件只管画：数据 / 建房都在 Hub（useLobbyQueues），截图样稿可以直接渲染。 -->
  <div class="mp" :style="rootStyle">
    <Transition name="mp-swap" mode="out-in">
      <div :key="active" class="mp-cols">
        <div v-for="side in SIDES" :key="side" class="mp-col" :class="`is-${side}`">
          <template v-if="loading">
            <div class="mp-plaque is-ghost" :style="plaqueStyle(side, 0, 1)">
              <span class="mp-plaque__n">读取中…</span>
            </div>
          </template>
          <template v-else>
            <button
              v-for="(q, i) in cols[side]"
              :key="q.id"
              ref="plaques"
              type="button"
              class="mp-plaque"
              :class="{ off: !q.ok, busy: busyId === q.id, hov: previewHover === q.id }"
              :style="
                plaqueStyle(side, i, cols[side].length + (side === 'right' && cols.more ? 1 : 0))
              "
              :disabled="busyId !== null"
              :aria-busy="busyId === q.id"
              :title="
                busyId === q.id
                  ? `正在创建房间 · ${q.full ?? q.name}`
                  : q.ok
                    ? `创建房间 · ${q.full ?? q.name}（队列 ${q.id}）`
                    : `当前账号不满足条件 · ${q.full ?? q.name}（队列 ${q.id}）`
              "
              :aria-label="q.full ?? q.name"
              @click="emit('create', q.id, q.full ?? q.name)"
            >
              <span class="mp-plaque__ico">
                <img v-if="q.icon" :src="q.icon" alt="" draggable="false" @error="hide" />
              </span>
              <span class="mp-plaque__n">{{ busyId === q.id ? '建房中…' : q.name }}</span>
            </button>
            <button
              v-if="side === 'right' && cols.more"
              type="button"
              class="mp-plaque is-more"
              :style="plaqueStyle('right', cols.right.length, cols.right.length + 1)"
              title="在房间工具里看全部模式"
              @click="emit('more')"
            >
              <span class="mp-plaque__ico"><i class="mp-gem" /></span>
              <span class="mp-plaque__n">更多模式 ›</span>
            </button>
            <div
              v-if="side === 'left' && !items.length"
              class="mp-plaque is-ghost"
              :style="plaqueStyle('left', 0, 1)"
            >
              <span class="mp-plaque__n">{{ emptyText }}</span>
            </div>
          </template>
        </div>
      </div>
    </Transition>

    <!-- 分组徽章：托台下面一排 -->
    <div class="mp-tabs" role="tablist" aria-label="模式分组" :style="tabsStyle">
      <template v-for="(g, i) in groups" :key="g.key">
        <i v-if="i" class="mp-sep" />
        <button
          type="button"
          role="tab"
          class="mp-tab"
          :class="{ on: g.key === active, empty: !g.count }"
          :aria-selected="g.key === active"
          :title="g.count ? `${g.label} · ${g.count} 个模式` : `${g.label} · 客户端没有开放`"
          @click="emit('group', g.key)"
        >
          <span class="mp-tab__medal">
            <img v-if="g.icon" :src="g.icon" alt="" draggable="false" @error="hide" />
            <i v-else class="mp-gem" />
          </span>
          <span class="mp-tab__t">{{ g.label }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Box } from '@shared/haru/hub-regions'
import { pickerLayout } from '@shared/haru/hub-picker'
import { computed, ref } from 'vue'

export interface PickerItem {
  id: number
  /** 铭牌上的短名 */
  name: string
  /** 全名（悬停 / 提示 / 建房消息用）；没有就用 name */
  full?: string
  ok: boolean
  icon?: string
}
export interface PickerTab {
  key: string
  label: string
  icon?: string
  count: number
}

const props = defineProps<{
  /** 核心的位置（舞台像素） */
  box: Box
  groups: PickerTab[]
  active: string
  items: PickerItem[]
  loading: boolean
  busyId: number | null
  /** 这一组没有开放的模式时那一句 */
  emptyText: string
  /** 截图样稿用：把这一块画成悬停态 */
  previewHover?: number | null
}>()
const emit = defineEmits<{
  group: [key: string]
  create: [id: number, name: string]
  more: []
}>()

const SIDES = ['left', 'right'] as const
type Side = (typeof SIDES)[number]

/** 铭牌尺寸 / 和核心的间距（舞台像素） */
const W = 140
const H = 36
const GAP = 10
const MARGIN = 2

const cols = computed(() => pickerLayout(props.items))

const rootStyle = computed(() => ({
  '--mp-w': `${W}px`,
  '--mp-h': `${H}px`
}))

/** 一列 n 块，竖直居中在核心中线上；沿着核心的圆弧，上下两块往核心靠一点 */
const plaqueStyle = (side: Side, i: number, n: number) => {
  const r = props.box.w / 2
  const cx = props.box.x + r
  const cy = props.box.y + r
  const dy = (i - (n - 1) / 2) * (H + GAP)
  const arc = r - Math.sqrt(Math.max(0, r * r - dy * dy))
  const top = cy + dy - H / 2
  const left = side === 'left' ? cx - r - MARGIN - W + arc : cx + r + MARGIN - arc
  return { left: `${left}px`, top: `${top}px`, '--i': i }
}

/** 托台（64px）下面一排 */
const tabsStyle = computed(() => ({
  left: `${props.box.x + props.box.w / 2}px`,
  top: `${props.box.y + props.box.h + 68}px`
}))

const plaques = ref<HTMLButtonElement[]>([])
/** 点核心（「选择模式」）时把焦点放到第一块可点的铭牌上 */
const focusFirst = () => plaques.value.find((b) => !b.disabled)?.focus()
defineExpose({ focusFirst })

const hide = (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden')
</script>

<style scoped>
.mp {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  /* 客户端同款：暗底 + 金边 + 海克斯青 */
  --mp-fill: #1e2328;
  --mp-fill2: #010a13;
  --mp-gold-a: var(--la-gold-2, #c8aa6e);
  --mp-gold-b: #785a28;
  --mp-teal: var(--la-teal, #0ac8b9);
  --mp-text: #f0e6d2;
  --mp-dim: #a09b8c;
  font-family: 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif;
}
.mp-cols,
.mp-col {
  position: absolute;
  inset: 0;
}

/* ===== 铭牌：外层 = 金色渐变边，::before = 里面的暗底（同一个异形，内缩 1px） ===== */
.mp-plaque {
  --tip: 14px;
  --cut: 7px;
  position: absolute;
  width: var(--mp-w);
  height: var(--mp-h);
  padding: 0;
  border: 0;
  pointer-events: auto;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--mp-text);
  background: linear-gradient(180deg, var(--mp-gold-a), var(--mp-gold-b));
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.55));
  transition:
    transform 0.16s ease,
    opacity 0.16s ease,
    filter 0.16s ease;
  animation: mp-in 0.32s ease-out backwards;
  animation-delay: calc(var(--i, 0) * 40ms);
}
.mp-plaque::before {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 1px;
  background:
    radial-gradient(
      ellipse 60% 120% at var(--glow-x) 50%,
      var(--glow, transparent),
      transparent 70%
    ),
    linear-gradient(180deg, var(--mp-fill), var(--mp-fill2));
  clip-path: inherit;
  z-index: 0;
}
.is-left .mp-plaque {
  --glow-x: 88%;
  flex-direction: row-reverse;
  padding: 0 calc(var(--tip) + 2px) 0 10px;
  clip-path: polygon(
    var(--cut) 0,
    calc(100% - var(--tip)) 0,
    100% 50%,
    calc(100% - var(--tip)) 100%,
    var(--cut) 100%,
    0 calc(100% - var(--cut)),
    0 var(--cut)
  );
  --in: 10px;
}
.is-right .mp-plaque {
  --glow-x: 12%;
  padding: 0 10px 0 calc(var(--tip) + 2px);
  clip-path: polygon(
    0 50%,
    var(--tip) 0,
    calc(100% - var(--cut)) 0,
    100% var(--cut),
    100% calc(100% - var(--cut)),
    calc(100% - var(--cut)) 100%,
    var(--tip) 100%
  );
  --in: -10px;
}
.mp-plaque__ico,
.mp-plaque__n {
  position: relative;
  z-index: 1;
}
.mp-plaque__ico {
  flex: none;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
}
/* 官方模式图标本身就是徽记（透明底），不再套圆框 */
.mp-plaque__ico img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.8));
  transition: filter 0.16s;
}
.mp-plaque__ico .mp-gem {
  width: 18px;
  height: 18px;
}
.mp-plaque__n {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-shadow: 0 1px 2px #000;
}
.is-left .mp-plaque__n {
  text-align: right;
}

/* 悬停 / 键盘：边换成海克斯青 → 城邦色，里面亮一点，往核心靠 2px */
.mp-plaque:not(:disabled):not(.is-ghost):hover,
.mp-plaque.hov,
.mp-plaque:focus-visible {
  --glow: color-mix(in srgb, var(--rg-accent, #0ac8b9) 38%, transparent);
  background: linear-gradient(180deg, var(--mp-teal), var(--rg-accent, #0ac8b9));
  color: #fff;
  filter: drop-shadow(0 0 8px color-mix(in srgb, var(--mp-teal) 55%, transparent))
    drop-shadow(0 2px 6px rgba(0, 0, 0, 0.55));
  outline: none;
}
.is-left .mp-plaque:not(:disabled):not(.is-ghost):hover,
.is-left .mp-plaque.hov,
.is-left .mp-plaque:focus-visible {
  transform: translateX(2px);
}
.is-right .mp-plaque:not(:disabled):not(.is-ghost):hover,
.is-right .mp-plaque.hov,
.is-right .mp-plaque:focus-visible {
  transform: translateX(-2px);
}
.mp-plaque:not(:disabled):hover .mp-plaque__ico img,
.mp-plaque.hov .mp-plaque__ico img,
.mp-plaque:focus-visible .mp-plaque__ico img {
  filter: drop-shadow(0 0 4px var(--mp-teal)) brightness(1.15);
}
.mp-plaque:not(:disabled):active {
  filter: brightness(0.92) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.55));
}
.mp-plaque:disabled {
  cursor: default;
}
.mp-plaque:disabled:not(.busy) {
  opacity: 0.55;
}
.mp-plaque.off {
  --mp-text: var(--mp-dim);
}
.mp-plaque.off .mp-plaque__ico img {
  filter: grayscale(1) brightness(0.8);
}
/* 建房中：青色边来回扫（只动 background-position） */
.mp-plaque.busy {
  background: linear-gradient(
    90deg,
    var(--mp-gold-b),
    var(--mp-teal) 40%,
    #e9fffd 50%,
    var(--mp-teal) 60%,
    var(--mp-gold-b)
  );
  background-size: 250% 100%;
  animation: mp-sweep 1.1s linear infinite;
  --glow: rgba(10, 200, 185, 0.3);
  color: #e9fffd;
}
.mp-plaque.busy .mp-plaque__ico img {
  animation: mp-pulse 0.9s ease-in-out infinite alternate;
}
.mp-plaque.is-ghost {
  cursor: default;
  --mp-text: var(--mp-dim);
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.55), rgba(120, 90, 40, 0.55));
  width: calc(var(--mp-w) + 40px);
}
.is-left .mp-plaque.is-ghost {
  margin-left: -40px;
}
.mp-plaque.is-ghost .mp-plaque__n {
  font-weight: 400;
  font-size: 12px;
}
.mp-plaque.is-more .mp-plaque__n {
  color: var(--mp-gold-a);
}

/* ===== 分组徽章 ===== */
.mp-tabs {
  position: absolute;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  pointer-events: auto;
  white-space: nowrap;
  animation: mp-fade 0.32s ease-out backwards;
}
.mp-sep {
  width: 5px;
  height: 5px;
  background: var(--mp-gold-b);
  transform: rotate(45deg);
  flex: none;
}
.mp-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 4px;
  border: 0;
  background: none;
  cursor: pointer;
  color: var(--mp-dim);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
  text-shadow:
    0 1px 2px #000,
    0 0 8px rgba(0, 0, 0, 0.9);
  position: relative;
  transition: color 0.16s;
}
.mp-tab__medal {
  flex: none;
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  border-radius: 50%;
  padding: 1px;
  background: linear-gradient(180deg, var(--mp-gold-a), var(--mp-gold-b));
  display: grid;
  place-items: center;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  transition: box-shadow 0.16s;
}
.mp-tab__medal::before {
  content: '';
  grid-area: 1 / 1;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle, #0b1a22, #010a13);
}
.mp-tab__medal img,
.mp-tab__medal .mp-gem {
  grid-area: 1 / 1;
  position: relative;
  width: 80%;
  height: 80%;
  object-fit: contain;
  filter: saturate(0.4) brightness(0.7);
  transition: filter 0.16s;
}
.mp-gem {
  display: block;
  position: relative;
}
.mp-gem::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 7px;
  height: 7px;
  margin: -3.5px 0 0 -3.5px;
  transform: rotate(45deg);
  background: var(--mp-teal);
  box-shadow: 0 0 5px var(--mp-teal);
}
.mp-tab__t {
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp-tab:hover {
  color: var(--mp-text);
}
.mp-tab:hover .mp-tab__medal img {
  filter: none;
}
.mp-tab.on {
  color: var(--la-gold-1, #f0e6d2);
}
.mp-tab.on .mp-tab__medal {
  background: linear-gradient(180deg, #f0e6d2, var(--mp-gold-a) 45%, var(--mp-gold-b));
  box-shadow:
    0 0 0 1px rgba(10, 200, 185, 0.5),
    0 0 10px rgba(10, 200, 185, 0.55);
}
.mp-tab.on .mp-tab__medal img {
  filter: none;
}
/* 选中：底下一条青线，中间一颗小菱形 */
.mp-tab.on::after {
  content: '';
  position: absolute;
  left: 30px;
  right: 4px;
  bottom: -2px;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--mp-teal), transparent);
}
.mp-tab.empty:not(.on) {
  opacity: 0.6;
}
.mp-tab:focus-visible {
  outline: 1px solid var(--mp-teal);
  outline-offset: 2px;
}

/* ===== 动效 ===== */
@keyframes mp-in {
  from {
    opacity: 0;
    transform: translateX(var(--in, 0));
  }
}
@keyframes mp-fade {
  from {
    opacity: 0;
    transform: translate(-50%, 6px);
  }
}
@keyframes mp-pulse {
  to {
    opacity: 0.55;
  }
}
@keyframes mp-sweep {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -150% 0;
  }
}
.mp-swap-enter-active,
.mp-swap-leave-active {
  transition: opacity 0.12s ease;
}
.mp-swap-enter-from,
.mp-swap-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mp-plaque,
  .mp-tabs {
    animation: none;
  }
  .mp-plaque.busy .mp-plaque__ico img {
    animation: none;
  }
  .mp-plaque.busy {
    animation: none;
    background: linear-gradient(180deg, var(--mp-teal), var(--mp-gold-b));
  }
  .mp-plaque,
  .mp-swap-enter-active,
  .mp-swap-leave-active {
    transition: none;
  }
}
</style>
