<template>
  <!-- 1.6.80：卡片的共用部分（结构 + 逻辑 + 共用样式）；每个城邦的版式在 regions/<key>.vue。
       1.6.65：对局内提示卡片。整窗鼠标穿透，只有一张卡、不出声
       1.6.78：每个城邦一套版式（外形、纹理、装饰件、装备槽形状都不同），素材用城邦素材包；
       装饰都在窗口内、不压文字；设置里「调整位置」时可以拖动 -->
  <Transition name="hint">
    <div
      v-if="hint"
      class="card"
      :class="[`r-${theme.key}`, { 'is-evil': plan?.offMeta, 'is-arranging': arranging }]"
      @pointerdown="onDown"
    >
      <div v-if="art.main" class="bg" :style="{ backgroundImage: `url(${art.main})` }" />
      <template v-for="(d, i) in decor" :key="i">
        <img v-if="d.src" class="d" :class="d.cls" :src="d.src" />
        <div v-else class="d-css" :class="d.cls" />
      </template>

      <div class="crest">
        <img v-if="art.crest" class="c" :src="art.crest" />
        <img v-if="plan?.offMeta" class="evb" :src="chaosBadge" alt="邪" title="邪道玩法" />
      </div>

      <div class="body">
        <div class="hd">
          <span class="t">{{ preview && !arranging ? '预览 · ' : '' }}{{ titleText }}</span>
          <span class="n">
            <template v-if="plan"
              >{{ plan.ownedCount }}<small>/{{ plan.items.length }}</small></template
            >
            <template v-else>{{ hint.dead ? 'KIA' : 'GO' }}</template>
          </span>
        </div>

        <template v-if="plan">
          <div v-if="plan.options.length > 1" class="tabs">
            <span
              v-for="(o, i) in plan.options"
              :key="o.tag + i"
              class="tab"
              :class="{ on: i === plan.active, evil: o.offMeta }"
            >
              <b>{{ o.tag }}</b
              >{{ shortLabel(o.label) }}<em>{{ o.ownedCount }}/{{ o.items.length }}</em>
            </span>
          </div>
          <div class="nx-line">
            <i>{{ plan.next ? '下一件' : '已齐' }}</i>
            <b>{{ plan.next ? plan.next.name : '出装已齐' }}</b>
            <span>{{ plan.label }}{{ plan.offMeta ? ' · 非主流' : '' }}</span>
          </div>
          <div class="slots">
            <span
              v-for="it in plan.items"
              :key="it.id"
              class="s"
              :class="{ own: it.owned, nx: plan.next?.id === it.id, txt: !it.icon }"
            >
              <img
                v-if="it.icon"
                :src="it.icon"
                @error="(e) => ((e.target as HTMLImageElement).style.display = 'none')"
              />
              <span v-else>{{ it.name.slice(0, 2) }}</span>
            </span>
          </div>
        </template>

        <div v-if="threatText" class="th"><i>威胁</i><span v-html="threatText" /></div>
        <div v-else-if="hint.dead && s.showEvent && hint.event" class="th">
          <i>战况</i><span>{{ hint.event }}</span>
        </div>
        <div v-else-if="!hint.dead && plan" class="th mute"><i>提示</i>离开泉水后自动收起</div>
      </div>

      <div class="ft">
        {{ theme.latin }}<span>{{ theme.name }} · {{ theme.place }}</span>
      </div>

      <div v-if="arranging" class="arrange" @pointerdown.stop>
        <span>按住卡片拖到想要的位置</span>
        <button @click="reset">复位</button>
        <button class="ok" @click="done">完成</button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { type HintItemPlan, planProgress } from '@shared/haru/game-hint'
import chaosBadge from '@renderer-shared/assets/badges/chaos-sm.webp'
import { regionEmblem } from '../src-main-window/components/region/emblems'
import { REGION_THEMES, isRegionKey } from '@shared/haru/hub-regions'
import { computed } from 'vue'

import type { HintDecor } from './hint-types'

const props = defineProps<{
  /** [开局标题, 阵亡标题] */
  titles: [string, string]
  /** 装饰件：a = 素材编号（图片），没有 a 的是纯 CSS 装饰 */
  decor: HintDecor[]
}>()

const store = useGameHintWindowStore()
const wm = useInstance(WindowManagerRenderer)
const hint = computed(() => store.hint)
const preview = computed(() => store.preview)
const arranging = computed(() => store.arranging)
const s = store.settings

// 预览时还没有导入过出装，就给一份示例（只有名字，没有图标）
const DEMO_PLAN: HintItemPlan = {
  championId: 0,
  plans: [
    {
      tag: 'A',
      label: '法强流',
      items: ['法师之靴', '卢登的伙伴', '影焰', '灭世者的死亡之帽', '虚空之杖', '中娅沙漏'].map(
        (name, i) => ({ id: -1 - i, name })
      )
    },
    {
      tag: '邪修',
      label: '坦克流',
      offMeta: true,
      items: ['水银之靴', '日炎圣盾', '荆棘之甲', '振奋盔甲'].map((name, i) => ({
        id: -11 - i,
        name
      }))
    }
  ]
}

const plan = computed(() => {
  if (!s.showItems || !hint.value) return null
  const src = s.itemPlan ?? (preview.value ? DEMO_PLAN : null)
  return planProgress(src, hint.value.myItems)
})

/** 标签里只放短名（「法强流」→「法强」，「邪修 · 坦克流」→「坦克」） */
const shortLabel = (l: string) =>
  l
    .replace(/^邪修\s*·\s*/, '')
    .replace(/流.*$/, '')
    .slice(0, 4) || l.slice(0, 4)

const threatText = computed(() => {
  const h = hint.value
  if (!h?.dead) return ''
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const parts: string[] = []
  if (s.showThreat && h.threat) {
    const t = h.threat
    parts.push(`对面 <b>${esc(t.champion)}</b> ${t.kills}/${t.deaths}/${t.assists}`)
  }
  // 1.6.102：缩短，窄版式下也不被省略号截断
  if (s.showAntiHeal && h.enemyAntiHeal > 0) parts.push(`重伤 ×${h.enemyAntiHeal}`)
  return parts.join(' · ')
})

const theme = computed(() => REGION_THEMES[isRegionKey(s.region) ? s.region : 'noxus'])

/** 1.6.78：标题按城邦换说法（开局 / 阵亡），由城邦组件传入 */
const titleText = computed(() => (hint.value?.dead ? props.titles[1] : props.titles[0]))

// 和指挥台共用城邦素材（同一次构建里只打包一份）
const ASSETS = import.meta.glob('../src-main-window/assets/hub/regions/*/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const asset = (key: string, name: string) =>
  ASSETS[`../src-main-window/assets/hub/regions/${key}/${name}.webp`] ?? null
// 1.6.87：主图改用指挥台 layer 背景，去掉重复的 main.webp
const BGS = import.meta.glob('../src-main-window/assets/hub/layer/*/region-*-bg.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const art = computed(() => {
  const t = theme.value
  return {
    main: BGS[`../src-main-window/assets/hub/layer/${t.key}/region-${t.key}-bg.webp`] ?? null,
    crest: regionEmblem(t.key)
  }
})

const decor = computed(() => {
  const k = theme.value.key
  return props.decor.map((d) => ({ cls: d.cls, src: d.a ? asset(k, d.a) : null }))
})

// 拖动：按屏幕坐标的位移移动窗口（窗口不抢焦点，用 pointer capture 跟手）
let last: { x: number; y: number } | null = null
let pending = { dx: 0, dy: 0 }
let raf = 0
const flush = () => {
  raf = 0
  if (pending.dx || pending.dy) void wm.gameHintWindow.moveBy(pending.dx, pending.dy)
  pending = { dx: 0, dy: 0 }
}
const onMove = (e: PointerEvent) => {
  if (!last) return
  pending.dx += e.screenX - last.x
  pending.dy += e.screenY - last.y
  last = { x: e.screenX, y: e.screenY }
  if (!raf) raf = requestAnimationFrame(flush)
}
const onUp = (e: PointerEvent) => {
  last = null
  ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
}
const onDown = (e: PointerEvent) => {
  if (!arranging.value) return
  last = { x: e.screenX, y: e.screenY }
  ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}
const done = () => void wm.gameHintWindow.arrange(false)
const reset = () => void wm.gameHintWindow.resetPosition()
</script>

<style>
/* 共用样式（不加 scoped：这个窗口只有这一张卡，城邦样式在异步加载的 regions/<key>.vue 里，
   两边都不带 scoped 才能保持原来的优先级） */
.card {
  font-family: inherit;
  --a: #fff;
  --a2: #aaa;
  --ink: #eee;
  --bg0: #111;
  --bg1: #000;
  --shape: none;
  position: absolute;
  inset: 0;
  color: var(--ink);
  font-size: 12px;
}
.card::before {
  content: '';
  position: absolute;
  inset: 0;
  clip-path: var(--shape);
  background: var(--frame, var(--a));
}
.card > .bg {
  position: absolute;
  inset: 1.5px;
  clip-path: var(--shape);
  background-size: cover;
  background-position: 70% 40%;
  opacity: 0.22;
  mix-blend-mode: screen;
  z-index: 1;
}
.card::after {
  content: '';
  position: absolute;
  inset: 1.5px;
  clip-path: var(--shape);
  background: var(--fill, linear-gradient(160deg, var(--bg0), var(--bg1)));
  z-index: 0;
}
.d,
.d-css {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  object-fit: contain;
}
.crest {
  position: absolute;
  z-index: 4;
  left: 12px;
  top: 30px;
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.crest .c {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 0 8px color-mix(in srgb, var(--a) 60%, transparent));
}
.evb {
  position: absolute;
  right: -4px;
  top: -4px;
  width: 20px;
  height: 20px;
  width: 28px;
  height: 28px;
  right: -8px;
  top: -8px;
  object-fit: contain;
}
.body {
  position: absolute;
  z-index: 5;
  left: 96px;
  right: 14px;
  top: 10px;
  bottom: 22px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.hd {
  display: flex;
  align-items: baseline;
  gap: 8px;
  height: 22px;
}
.hd .t {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #fff;
  white-space: nowrap;
  text-shadow: 0 1px 2px #000;
}
.hd .n {
  margin-left: auto;
  font-family: Consolas, 'Cascadia Mono', 'DejaVu Sans Mono', monospace;
  font-size: 16px;
  font-weight: 700;
  color: var(--a);
}
.hd .n small {
  font-size: 10px;
  opacity: 0.6;
}
.tabs {
  display: flex;
  gap: 4px;
  margin: 6px 0 7px;
}
.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 18px;
  font-size: 10.5px;
  white-space: nowrap;
  color: color-mix(in srgb, var(--ink) 60%, transparent);
  background: rgba(255, 255, 255, 0.06);
}
.tab b {
  font-size: 10px;
}
.tab em {
  font-style: normal;
  font-family: Consolas, 'Cascadia Mono', 'DejaVu Sans Mono', monospace;
  font-size: 9px;
  opacity: 0.7;
}
.tab.on {
  color: #111;
  background: var(--a);
}
.tab.evil {
  color: #d9a6ff;
  background: rgba(150, 60, 220, 0.18);
}
.tab.evil.on {
  color: #fff;
  background: linear-gradient(90deg, #8a2be2, #c04bff);
}
.nx-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
  margin-bottom: 6px;
  min-width: 0;
}
.nx-line i {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  color: var(--a);
  flex-shrink: 0;
}
.nx-line b {
  font-size: 12.5px;
  color: #fff;
  flex-shrink: 0;
}
.nx-line span {
  font-size: 10.5px;
  opacity: 0.55;
  overflow: hidden;
  text-overflow: ellipsis;
}
.slots {
  display: flex;
  gap: 6px;
  height: 28px;
  align-items: center;
}
.s {
  position: relative;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  padding: 1.5px;
  background: color-mix(in srgb, var(--a2) 60%, transparent);
  clip-path: var(--slot, none);
  border-radius: var(--slotr, 0);
}
.s img {
  display: block;
  width: 100%;
  height: 100%;
  clip-path: var(--slot, none);
  border-radius: var(--slotr, 0);
}
.s img {
  filter: grayscale(1) brightness(0.5);
}
/* 1.6.101：已有的亮、没有的灰（原来反了）；已有的底边中间一个小勾（槽有异形裁切，不能放在角上） */
.s.own img,
.s.nx img {
  filter: none;
}
.s.own::after {
  content: '✓';
  position: absolute;
  left: 50%;
  bottom: 1px;
  transform: translateX(-50%);
  width: 11px;
  height: 11px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  line-height: 1;
  color: #0b1a10;
  background: #8ff0a0;
  font-weight: 800;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6);
}
.s.nx {
  background: var(--a);
  box-shadow: 0 0 10px var(--a);
}
.th {
  margin-top: 7px;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.th i {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  margin-right: 6px;
  color: var(--a);
  border: 1px solid color-mix(in srgb, var(--a) 55%, transparent);
}
.th b {
  color: var(--a);
}
.th.mute {
  opacity: 0.55;
}
.ft {
  position: absolute;
  z-index: 5;
  left: 14px;
  right: 16px;
  bottom: 6px;
  display: flex;
  justify-content: space-between;
  font-size: 9px;
  letter-spacing: 0.3em;
  color: var(--a2);
  font-weight: 700;
  white-space: nowrap;
}
.ft span {
  letter-spacing: 0.06em;
  font-weight: 400;
  opacity: 0.6;
  color: var(--ink);
}
.is-evil .crest .c {
  filter: drop-shadow(0 0 10px #b04bff) hue-rotate(0deg);
}
</style>
