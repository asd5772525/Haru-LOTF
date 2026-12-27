<template>
  <!-- 1.6.65：阵亡时的提示卡片。整窗鼠标穿透，只有一张卡、不出声
       1.6.75：样式跟随指挥台当前城邦；设置里「调整位置」时可以拖动 -->
  <Transition name="hint">
    <div
      v-if="hint"
      class="card"
      :class="[`m-${theme.material}`, { 'is-arranging': arranging }]"
      :style="vars"
      @pointerdown="onDown"
    >
      <div class="edge" />
      <div class="timer">
        <template v-if="hint.dead">
          <b>{{ respawnLeft }}</b>
          <small>秒后复活</small>
        </template>
        <template v-else>
          <b class="gold-big">{{ hint.gold.toLocaleString() }}</b>
          <small>金币 · 开局</small>
        </template>
      </div>
      <div class="body">
        <div class="head">
          <span class="title"
            >{{ preview && !arranging ? '预览 · ' : '' }}{{ hint.dead ? '阵亡' : '开局出装' }}</span
          >
          <span class="place">{{ theme.name }} · {{ theme.place }}</span>
        </div>
        <div v-if="hint.dead" class="stats">
          <span class="chip"
            ><i>金币</i><b class="gold">{{ hint.gold.toLocaleString() }}</b></span
          >
          <span class="chip"
            ><i>人头</i><b>{{ hint.score.ally }}</b
            ><em>:</em><b class="enemy">{{ hint.score.enemy }}</b></span
          >
        </div>
        <!-- 1.6.76：选人时导入的第一套出装，已买的变暗，下一件高亮 -->
        <div v-if="plan" class="plan">
          <div class="plan__hd">
            <i>出装</i><span>{{ plan.label }}</span>
            <em v-if="plan.next">下一件 {{ plan.next.name }}</em>
          </div>
          <div class="plan__items">
            <span
              v-for="it in plan.items"
              :key="it.id"
              class="pi"
              :class="{ 'is-owned': it.owned, 'is-next': plan.next?.id === it.id }"
              >{{ it.name }}</span
            >
          </div>
        </div>
        <div v-if="hint.dead && s.showThreat && hint.threat" class="row">
          <i>注意</i>
          <span
            >对面 <b>{{ hint.threat.champion }}</b> {{ hint.threat.kills }}/{{
              hint.threat.deaths
            }}/{{ hint.threat.assists }}</span
          >
        </div>
        <div v-if="hint.dead && s.showAntiHeal && hint.enemyAntiHeal > 0" class="row">
          <i>重伤</i><span>对面已出 {{ hint.enemyAntiHeal }} 件</span>
        </div>
        <div v-if="hint.dead && !plan && s.showEvent && hint.event" class="row">
          <i>刚才</i><span>{{ hint.event }}</span>
        </div>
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
import { planProgress } from '@shared/haru/game-hint'
import { REGION_KEYS, REGION_THEMES, type RegionKey } from '@shared/haru/hub-regions'
import { computed, onBeforeUnmount, ref } from 'vue'

const store = useGameHintWindowStore()
const wm = useInstance(WindowManagerRenderer)
const hint = computed(() => store.hint)
const preview = computed(() => store.preview)
const arranging = computed(() => store.arranging)
const s = store.settings

const plan = computed(() =>
  s.showItems && hint.value ? planProgress(s.itemPlan, hint.value.myItems) : null
)

// 1.6.75：按主进程给的复活时间戳本地倒计时（以前 1 秒才刷一次、还向上取整，比游戏慢约 1 秒）
const now = ref(Date.now())
const tick = setInterval(() => (now.value = Date.now()), 100)
onBeforeUnmount(() => clearInterval(tick))
const respawnLeft = computed(() => {
  const h = hint.value
  if (!h) return 0
  if (!h.respawnAt || arranging.value) return h.respawnIn
  return Math.max(0, Math.ceil((h.respawnAt - now.value) / 1000))
})

const theme = computed(() => {
  const k = s.region as RegionKey
  return REGION_THEMES[REGION_KEYS.includes(k) ? k : 'noxus']
})
const vars = computed(() => {
  const p = theme.value.palette
  return {
    '--accent': p.accent,
    '--accent2': p.accent2,
    '--panel': p.panel,
    '--ink': p.ink,
    '--sky0': p.sky[0],
    '--sky1': p.sky[1]
  }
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
html,
body,
#app {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
  user-select: none;
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
</style>

<style scoped>
.card {
  box-sizing: border-box;
  position: absolute;
  inset: 6px;
  display: flex;
  gap: 12px;
  padding: 10px 12px 10px 14px;
  color: var(--ink);
  font-size: 12px;
  background:
    radial-gradient(
      120% 90% at 0% 0%,
      color-mix(in srgb, var(--accent) 22%, transparent),
      transparent 60%
    ),
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--sky0) 88%, #000),
      color-mix(in srgb, var(--sky1) 94%, #000)
    );
  border: 1px solid color-mix(in srgb, var(--accent2) 70%, transparent);
  border-radius: 4px;
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.6),
    inset 0 0 0 1px rgba(255, 255, 255, 0.04),
    0 10px 24px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}
/* 左侧主色竖条 + 角饰 */
.edge {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: linear-gradient(
    180deg,
    var(--accent),
    color-mix(in srgb, var(--accent) 20%, transparent)
  );
}
.card::before,
.card::after {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: var(--accent2);
  border-style: solid;
  pointer-events: none;
}
.card::before {
  top: 3px;
  right: 3px;
  border-width: 1px 1px 0 0;
}
.card::after {
  bottom: 3px;
  right: 3px;
  border-width: 0 1px 1px 0;
}
/* 材质：只改边和底纹，保持低调 */
.m-iron,
.m-rust,
.m-brass {
  border-radius: 2px;
}
.m-jade,
.m-astral,
.m-crystal {
  border-radius: 8px;
}
.m-ice {
  border-color: color-mix(in srgb, var(--accent) 60%, #fff 10%);
}

.timer {
  flex: 0 0 66px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-right: 1px solid color-mix(in srgb, var(--accent2) 30%, transparent);
  padding-right: 10px;
}
.timer b {
  font-size: 36px;
  line-height: 1;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: #fff;
  text-shadow: 0 0 12px var(--accent);
}
.timer small {
  margin-top: 4px;
  font-size: 11px;
  color: var(--accent2);
  white-space: nowrap;
}
.body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.title {
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.2em;
  color: var(--accent2);
}
.place {
  font-size: 10px;
  opacity: 0.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stats {
  display: flex;
  gap: 6px;
}
.chip {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.06);
  white-space: nowrap;
}
.chip b {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.chip em {
  font-style: normal;
  opacity: 0.5;
}
i {
  font-style: normal;
  font-size: 11px;
  opacity: 0.6;
  flex-shrink: 0;
}
.gold {
  color: #f0c75e;
}
.enemy {
  color: var(--accent);
}
.row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  line-height: 1.5;
  white-space: nowrap;
  overflow: hidden;
}
.row span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.row b {
  color: var(--accent);
}

.gold-big {
  font-size: 22px !important;
  color: #f0c75e !important;
  text-shadow: none !important;
}
.plan {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 2px;
}
.plan__hd {
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
}
.plan__hd span {
  opacity: 0.75;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.plan__hd em {
  margin-left: auto;
  font-style: normal;
  font-size: 11px;
  color: var(--accent2);
  white-space: nowrap;
}
.plan__items {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  max-height: 40px;
  overflow: hidden;
}
.pi {
  font-size: 11px;
  line-height: 17px;
  padding: 0 5px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.08);
  max-width: 96px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pi.is-owned {
  opacity: 0.4;
  text-decoration: line-through;
}
.pi.is-next {
  border-color: var(--accent);
  color: #fff;
  box-shadow: 0 0 6px color-mix(in srgb, var(--accent) 50%, transparent);
}

/* 调整位置 */
.card.is-arranging {
  cursor: move;
  outline: 1px dashed var(--accent2);
  outline-offset: -4px;
}
.arrange {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: rgba(0, 0, 0, 0.82);
  font-size: 11px;
  cursor: default;
}
.arrange span {
  flex: 1;
  opacity: 0.8;
}
.arrange button {
  border: 1px solid color-mix(in srgb, var(--accent2) 60%, transparent);
  background: transparent;
  color: var(--ink);
  font-size: 11px;
  padding: 1px 10px;
  border-radius: 3px;
  cursor: pointer;
}
.arrange button.ok {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.hint-enter-active,
.hint-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.hint-enter-from,
.hint-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
