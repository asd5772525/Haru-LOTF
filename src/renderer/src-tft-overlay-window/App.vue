<template>
  <div class="ov" :class="{ 'is-through': s.settings.clickThrough }">
    <!-- 1.6.38：大乱斗推荐海克斯（只显示，不点击游戏） -->
    <template v-if="aram">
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
        {{ aram.source === 'opgg' ? 'OP.GG 海克斯大乱斗' : '国服掌盟海克斯大乱斗' }}{{ aram.statDate ? ` · ${aram.statDate}` : '' }}
        · 只显示，不点击游戏 · Alt+Shift+T 开关
      </div>
    </template>
    <template v-else>
    <div class="ov-head">
      <span v-if="lineup?.quality" class="ov-q">{{ lineup.quality }}</span>
      <span class="ov-name" :title="lineup?.name">{{ lineup?.name ?? '云顶小窗' }}</span>
      <span v-if="lineup?.tempo" class="ov-tempo">{{ lineup.tempo }}</span>
      <span class="ov-spacer" />
      <span class="ov-actions" @mouseenter="hoverControls(true)" @mouseleave="hoverControls(false)">
        <template v-if="hasImages">
          <button class="ov-btn" title="缩小图片" :disabled="imgZoom <= 1" @click="zoomBy(-1)">图−</button>
          <button class="ov-btn" title="放大图片（放大后可滚动查看）" @click="zoomBy(1)">图+</button>
        </template>
        <template v-if="cycleCount > 1">
          <button class="ov-btn" title="上一个阵容（Alt+Shift+←）" @click="wm.tftOverlayWindow.cycleLineup(-1)">‹</button>
          <button class="ov-btn" title="下一个阵容（Alt+Shift+→）" @click="wm.tftOverlayWindow.cycleLineup(1)">›</button>
        </template>
        <button v-if="lineup?.code" class="ov-btn" title="复制阵容码，去云顶阵容规划器粘贴导入" @click="copyCode">
          {{ codeCopied ? '已复制' : '复制码' }}
        </button>
        <button
          class="ov-btn"
          :title="expanded ? '收起：只看成型阵容' : '展开：看过渡阵容、运营和阵容图'"
          @click="toggleExpanded"
        >
          {{ expanded ? '收起' : '展开' }}
        </button>
        <button
          class="ov-btn"
          :class="{ 'is-active': s.settings.clickThrough }"
          :title="s.settings.clickThrough ? '点一下关闭鼠标穿透' : '开启鼠标穿透（点击会落到游戏里，按钮仍可点）'"
          @click="toggleThrough"
        >
          {{ s.settings.clickThrough ? '穿透中' : '穿透' }}
        </button>
        <button class="ov-btn" title="隐藏（Alt+Shift+T 可再打开）" @click="wm.tftOverlayWindow.hide()">
          ✕
        </button>
      </span>
    </div>

    <Transition name="ov-toast">
      <div v-if="cycleToast" class="ov-cycle-toast">
        <template v-if="cycleCount">
          <small>{{ cycleToast.kind }} · {{ cycleToast.index }} / {{ cycleCount }}</small>
          <b>{{ cycleToast.name }}</b>
          <small v-if="cycleToast.copied">阵容码已复制</small>
        </template>
        <template v-else>
          <b>没有可切换的阵容</b>
          <small>先在主窗口收藏阵容，或添加「我的阵容」</small>
        </template>
      </div>
    </Transition>

    <div v-if="showImportHint" class="ov-hint">
      阵容码已复制：打开云顶客户端的「阵容规划器」→ 导入 / Ctrl+V 粘贴，即可开启拿牌提醒
    </div>

    <Transition name="ov-mode" mode="out-in">
      <div v-if="expanded && lineup" key="detail" class="ov-detail">
        <!-- 阵容图（我的阵容 / 公众号一图） -->
        <img
          v-for="(img, i) in lineup.images ?? []"
          :key="`img${i}`"
          class="ov-image"
          :style="imgStyle"
          :src="img"
          draggable="false"
          title="点击放大 / 还原"
          @click="toggleZoom"
        />

        <!-- 过渡：前期 → 中期 → 成型，标出每一步新上的棋子 -->
        <section v-if="stages.length" class="ov-sec">
          <div class="ov-sec-title">过渡路线</div>
          <div v-for="(st, i) in stages" :key="st.label" class="ov-stage">
            <div class="ov-stage-head">
              <b>{{ st.label }}</b>
              <span v-if="st.level">{{ st.level }} 级</span>
              <span v-if="st.round">{{ st.round }}</span>
              <span v-if="i > 0 && st.added.length" class="ov-stage-diff">
                +{{ st.added.length }} 换 {{ st.removed.length }}
              </span>
            </div>
            <div class="ov-stage-heroes">
              <div
                v-for="h in st.heroes"
                :key="h.heroId"
                class="ov-mini"
                :class="{ 'is-new': i > 0 && st.addedIds.has(h.heroId), 'is-carry': h.carry }"
                :title="h.name"
              >
                <img v-if="h.image" :src="h.image" draggable="false" :style="{ '--cc': costColor(h.cost) }" />
                <span>{{ h.name }}</span>
              </div>
            </div>
            <div v-if="i > 0 && st.removed.length" class="ov-stage-out">
              卖掉：{{ st.removed.map((h) => h.name).join('、') }}
            </div>
          </div>
        </section>

        <!-- 成型阵容 + 装备 -->
        <section v-if="lineup.heroes.length" class="ov-sec">
          <div class="ov-sec-title">成型与装备</div>
          <div class="ov-grid ov-grid--flat">
            <div
              v-for="h in lineup.heroes"
              :key="h.heroId"
              class="ov-hero"
              :class="{ 'is-carry': h.carry }"
            >
              <div class="ov-avatar" :style="{ '--cc': costColor(h.cost) }">
                <img v-if="h.image" :src="h.image" draggable="false" />
                <span v-if="h.cost" class="ov-cost">{{ h.cost }}</span>
              </div>
              <div class="ov-hero-name">{{ h.name }}</div>
              <div v-if="h.items.length" class="ov-items">
                <img v-for="(it, j) in h.items" :key="j" :src="it.image" :title="it.name" />
              </div>
            </div>
          </div>
        </section>

        <!-- 运营 / D 牌 / 装备 / 站位 -->
        <section v-for="t in lineup.tips ?? []" :key="t.label" class="ov-sec">
          <div class="ov-sec-title">{{ t.label }}</div>
          <p class="ov-tip">{{ t.text }}</p>
        </section>

        <div v-if="!stages.length && !(lineup.tips ?? []).length && !(lineup.images ?? []).length" class="ov-empty">
          这套阵容没有过渡数据。从「阵容排行」设为小窗的阵容会带前期、中期过渡和运营说明。
        </div>
      </div>

      <div v-else key="grid" class="ov-mode-wrap">
    <div v-if="lineup && lineup.heroes.length" class="ov-grid">
        <div
          v-for="h in lineup.heroes"
          :key="h.heroId"
          class="ov-hero"
          :class="{ 'is-carry': h.carry }"
        >
          <div class="ov-avatar" :style="{ '--cc': costColor(h.cost) }">
            <img v-if="h.image" :src="h.image" draggable="false" />
            <span v-if="h.cost" class="ov-cost">{{ h.cost }}</span>
          </div>
          <div class="ov-hero-name">{{ h.name }}</div>
          <div v-if="h.items.length" class="ov-items">
            <img v-for="(it, i) in h.items" :key="i" :src="it.image" :title="it.name" />
          </div>
        </div>
      </div>
      <!-- 只有阵容图、没解析出棋子（比如导入时没连客户端）：收起时也直接显示图 -->
      <div v-else-if="lineup && (lineup.images ?? []).length" class="ov-detail">
        <img
          v-for="(img, i) in lineup.images"
          :key="`cimg${i}`"
          class="ov-image"
          :style="imgStyle"
          :src="img"
          draggable="false"
          title="点击放大 / 还原"
          @click="toggleZoom"
        />
      </div>
      <div v-else-if="lineup" class="ov-empty">
        这套阵容没有棋子信息和阵容图。连上客户端后在「我的阵容」里重新设为小窗即可。
      </div>
      <div v-else class="ov-empty">
        还没有选定阵容。<br />在 Haru-LOTF「云顶之弈」里点阵容的「设为小窗阵容」。
      </div>
      </div>
    </Transition>

    <div v-if="!lineup" class="ov-foot">
      只显示你选定的阵容，不读取游戏画面。游戏需用「无边框」模式，全屏独占时看不到小窗。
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
import { computed, onBeforeUnmount, ref } from 'vue'

const s = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)
const lineup = computed(() => s.settings.lineup)
/** 1.6.38：有大乱斗海克斯快照时显示海克斯 */
const aram = computed(() => s.settings.aramAugments)

const COST_COLORS: Record<number, string> = {
  1: '#9aa4af',
  2: '#1bc660',
  3: '#0b8bd6',
  4: '#c440da',
  5: '#ffb93b'
}
const costColor = (c: number) => COST_COLORS[c] ?? '#666'
const toggleThrough = () => wm.tftOverlayWindow.setClickThrough(!s.settings.clickThrough)

const expanded = computed(() => !!s.settings.expanded)
const toggleExpanded = () => wm.tftOverlayWindow.setExpanded(!expanded.value)

// 穿透模式下，鼠标移到按钮 / 把手上临时接收点击（否则关不掉穿透）
let hovering = false
const hoverControls = (v: boolean) => {
  if (resizing && !v) return
  hovering = v
  void wm.tftOverlayWindow.setHoverControls(v)
}

// 图片缩放：1 = 铺满宽度；放大后可滚动
const ZOOMS = [1, 1.5, 2, 3]
const imgZoom = ref(Number(localStorage.getItem('haru-ov-img-zoom')) || 1)
const setZoom = (z: number) => {
  imgZoom.value = z
  localStorage.setItem('haru-ov-img-zoom', String(z))
}
const zoomBy = (d: number) => {
  const i = Math.max(0, ZOOMS.indexOf(imgZoom.value))
  setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + d))])
}
const toggleZoom = () => setZoom(imgZoom.value > 1 ? 1 : 2)
const imgStyle = computed(() => ({
  width: `${imgZoom.value * 100}%`,
  maxWidth: 'none',
  cursor: imgZoom.value > 1 ? 'zoom-out' : 'zoom-in'
}))
const hasImages = computed(() => (lineup.value?.images ?? []).length > 0)

// 阵容码：设为小窗时主窗口已自动复制，这里显示提示，也能再复制
const now = ref(Date.now())
const tick = setInterval(() => (now.value = Date.now()), 250)
onBeforeUnmount(() => clearInterval(tick))
const showImportHint = computed(
  () => !!lineup.value?.copiedAt && now.value - lineup.value.copiedAt < 15_000
)
// 快捷键切换阵容后，小窗中间显示 2 秒阵容名
const cycleCount = computed(() => s.settings.cycle?.length ?? 0)
const cycleToast = computed(() => {
  const l = lineup.value
  if (!l?.cycledAt || now.value - l.cycledAt > 2000) return null
  const idx = (s.settings.cycle ?? []).findIndex((x) => x.name === l.name)
  return {
    name: l.name,
    index: idx + 1,
    kind: l.cycleKind === 'mine' ? '我的阵容' : '收藏',
    copied: !!l.copiedAt && Math.abs(l.copiedAt - l.cycledAt) < 1000
  }
})

const codeCopied = ref(false)
const copyCode = async () => {
  const code = lineup.value?.code
  if (!code) return
  try {
    await navigator.clipboard.writeText(code)
  } catch {
    // 窗口没焦点时可能失败，用老办法
    const ta = document.createElement('textarea')
    ta.value = code
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
  codeCopied.value = true
  setTimeout(() => (codeCopied.value = false), 1500)
}

// 右下角把手调整大小
let resizing = false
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

/** 每个阶段相对上一阶段：新上了谁、卖了谁 */
const stages = computed(() => {
  const list = lineup.value?.stages ?? []
  return list.map((st, i) => {
    const prev = new Set((list[i - 1]?.heroes ?? []).map((h) => h.heroId))
    const cur = new Set(st.heroes.map((h) => h.heroId))
    const added = st.heroes.filter((h) => !prev.has(h.heroId))
    const removed = i > 0 ? list[i - 1].heroes.filter((h) => !cur.has(h.heroId)) : []
    return { ...st, added, removed, addedIds: new Set(added.map((h) => h.heroId)) }
  })
})
</script>

<style>
.ova-champ {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid rgba(212, 175, 55, 0.6);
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
  border: 1px solid rgba(212, 175, 55, 0.35);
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
  border-bottom: 1px solid rgba(212, 175, 55, 0.18);
  background: linear-gradient(180deg, rgba(212, 175, 55, 0.12), rgba(212, 175, 55, 0.03));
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
  color: #f3d98b;
}
.ov-spacer {
  flex: 1;
}
.ov-btn {
  -webkit-app-region: no-drag;
  flex-shrink: 0;
  padding: 1px 6px;
  border: 1px solid rgba(212, 175, 55, 0.35);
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
  border: 1px solid rgba(212, 175, 55, 0.5);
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
  background: rgba(212, 175, 55, 0.12);
}
.ov-btn:focus-visible {
  outline: 1px solid #d4af37;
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
  border: 1px solid rgba(212, 175, 55, 0.16);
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
  color: #f3d98b;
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
  border-top: 1px solid rgba(212, 175, 55, 0.18);
}
</style>
