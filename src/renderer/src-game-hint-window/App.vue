<template>
  <!-- 1.6.65：阵亡时的提示卡片。整窗鼠标穿透，只有一张卡、不出声 -->
  <Transition name="hint">
    <div v-if="hint" class="card">
      <div class="head">
        <span class="title">{{ preview ? '预览 · ' : '' }}阵亡</span>
        <span class="respawn"
          ><b>{{ hint.respawnIn }}</b> 秒后复活</span
        >
      </div>
      <div class="row">
        <span class="k">金币</span><b class="gold">{{ hint.gold.toLocaleString() }}</b>
        <span class="score">人头 {{ hint.score.ally }} : {{ hint.score.enemy }}</span>
      </div>
      <div v-if="s.showThreat && hint.threat" class="row">
        <span class="k">注意</span>
        <span class="v"
          >对面 {{ hint.threat.champion }} {{ hint.threat.kills }}/{{ hint.threat.deaths }}/{{
            hint.threat.assists
          }}</span
        >
      </div>
      <div v-if="s.showAntiHeal && hint.enemyAntiHeal > 0" class="row">
        <span class="k">重伤</span><span class="v">对面已出 {{ hint.enemyAntiHeal }} 件</span>
      </div>
      <div v-if="s.showEvent && hint.event" class="row">
        <span class="k">刚才</span><span class="v">{{ hint.event }}</span>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { computed } from 'vue'

const store = useGameHintWindowStore()
const hint = computed(() => store.hint)
const preview = computed(() => store.preview)
const s = store.settings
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
  padding: 10px 14px;
  /* 海克斯金边：外层金线 + 内层深蓝，贴近游戏商店的配色 */
  border: 1px solid #c8aa6e;
  outline: 1px solid rgba(120, 90, 40, 0.6);
  outline-offset: 2px;
  background: linear-gradient(180deg, rgba(1, 10, 19, 0.92), rgba(9, 20, 40, 0.92));
  box-shadow: 0 0 18px rgba(0, 0, 0, 0.6);
  color: #f0e6d2;
  font-size: 13px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding-bottom: 6px;
  margin-bottom: 6px;
  border-bottom: 1px solid rgba(200, 170, 110, 0.35);
}
.title {
  color: #c8aa6e;
  font-weight: 700;
  letter-spacing: 2px;
}
.respawn {
  color: #a09b8c;
  font-size: 12px;
}
.respawn b {
  color: #f0e6d2;
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  line-height: 1.75;
  white-space: nowrap;
  overflow: hidden;
}
.k {
  flex-shrink: 0;
  color: #a09b8c;
  font-size: 12px;
}
.v {
  overflow: hidden;
  text-overflow: ellipsis;
}
.gold {
  color: #f0c75e;
  font-variant-numeric: tabular-nums;
}
.score {
  margin-left: auto;
  color: #a09b8c;
  font-size: 12px;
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
