<template>
  <div class="ov" :class="{ 'is-through': s.settings.clickThrough }">
    <div class="ov-head">
      <span v-if="lineup?.quality" class="ov-q">{{ lineup.quality }}</span>
      <span class="ov-name" :title="lineup?.name">{{ lineup?.name ?? '云顶小窗' }}</span>
      <span v-if="lineup?.tempo" class="ov-tempo">{{ lineup.tempo }}</span>
      <span class="ov-spacer" />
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
    <div v-else class="ov-empty">
      还没有选定阵容。<br />在 Haru-LOTF「云顶之弈」里点阵容的「设为小窗阵容」。
    </div>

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
