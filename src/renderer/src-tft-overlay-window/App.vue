<template>
  <div class="ov" :class="{ 'is-through': s.settings.clickThrough }">
    <div class="ov-head">
      <span v-if="lineup?.quality" class="ov-q">{{ lineup.quality }}</span>
      <span class="ov-name" :title="lineup?.name">{{ lineup?.name ?? '云顶小窗' }}</span>
      <span v-if="lineup?.tempo" class="ov-tempo">{{ lineup.tempo }}</span>
      <span class="ov-spacer" />
      <button
        class="ov-btn"
        :title="expanded ? '收起：只看成型阵容' : '展开：看过渡阵容、运营和阵容图'"
        @click="toggleExpanded"
      >
        {{ expanded ? '收起' : '展开' }}
      </button>
      <button
        class="ov-btn"
        :title="s.settings.clickThrough ? '关闭鼠标穿透' : '开启鼠标穿透（点击会落到游戏里）'"
        @click="toggleThrough"
      >
        {{ s.settings.clickThrough ? '穿透中' : '穿透' }}
      </button>
      <button class="ov-btn" title="隐藏（快捷键可再打开）" @click="wm.tftOverlayWindow.hide()">
        ✕
      </button>
    </div>

    <Transition name="ov-mode" mode="out-in">
      <div v-if="expanded && lineup" key="detail" class="ov-detail">
        <!-- 阵容图（我的阵容 / 公众号一图） -->
        <img
          v-for="(img, i) in lineup.images ?? []"
          :key="`img${i}`"
          class="ov-image"
          :src="img"
          draggable="false"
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
                <img v-if="h.image" :src="h.image" draggable="false" :style="{ borderColor: costColor(h.cost) }" />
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
              <div class="ov-avatar" :style="{ borderColor: costColor(h.cost) }">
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
          <div class="ov-avatar" :style="{ borderColor: costColor(h.cost) }">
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
          :src="img"
          draggable="false"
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

    <div class="ov-foot">
      只显示你选定的阵容，不读取游戏画面。游戏需用「无边框」模式，全屏独占时看不到小窗。
    </div>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { computed } from 'vue'

const s = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)
const lineup = computed(() => s.settings.lineup)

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
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 10px;
  border: 1px solid rgba(212, 175, 55, 0.45);
  background: rgba(12, 12, 16, 0.78);
  color: #f1e9d2;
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
  background: linear-gradient(180deg, rgba(212, 175, 55, 0.22), rgba(212, 175, 55, 0.06));
  -webkit-app-region: drag;
}
.ov-q {
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #1a1408;
  background: #e9cf7f;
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
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  font-size: 11px;
  color: #f1e9d2;
  background: rgba(255, 255, 255, 0.06);
  cursor: pointer;
}
.ov-btn:hover {
  background: rgba(255, 255, 255, 0.16);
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
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ov-detail::-webkit-scrollbar {
  width: 6px;
}
.ov-detail::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: rgba(233, 207, 127, 0.35);
}
.ov-image {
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
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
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
.ov-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  border: 2px solid #666;
  border-radius: 6px;
  overflow: hidden;
}
.ov-hero.is-carry .ov-avatar {
  width: 44px;
  height: 44px;
  box-shadow: 0 0 8px 2px rgba(240, 200, 80, 0.75);
}
.ov-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ov-cost {
  position: absolute;
  right: 0;
  bottom: 0;
  min-width: 12px;
  padding: 0 2px;
  font-size: 10px;
  line-height: 12px;
  font-weight: 700;
  text-align: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.78);
  border-top-left-radius: 4px;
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
  color: #bdb6a3;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
</style>
