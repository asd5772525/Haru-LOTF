<template>
  <!-- 1.6.85：未连接首页横幅左侧：没有方框，字和按钮直接压在原画渐隐区上。
       主按钮 = 画师的海克斯按钮；英雄联盟 / 云顶之弈 = 徽章 + 文字（悬停光环） -->
  <div class="hl">
    <div class="st" :title="hintTitle"><i class="st__gem" />{{ statusText }}</div>
    <h1 class="h1">召唤师，欢迎回来</h1>
    <div class="orn" aria-hidden="true"><i /></div>
    <p class="h2">启动后自动连接，连上后点核心开始匹配</p>

    <!-- 1.6.111：按钮改成英雄联盟客户端官方样式（纯 CSS）：主按钮金边深底 + 海克斯蓝宝石，下面两个细金边次级按钮 -->
    <div class="acts">
      <button
        type="button"
        class="hx"
        :disabled="wegameLaunching"
        v-tip="'打开 WeGame（已经开着会切到已有窗口）'"
        @click="emit('wegame')"
      >
        <b>{{ wegameLaunching ? '启动中…' : '启动 WeGame' }}</b>
      </button>
      <div class="links">
        <button
          type="button"
          class="lk"
          :disabled="lolLaunching"
          v-tip="'启动英雄联盟客户端，登录后自动连接'"
          @click="emit('lol')"
        >
          {{ lolLaunching ? '启动中…' : '英雄联盟' }}
        </button>
        <button
          type="button"
          class="lk"
          :disabled="wegameLaunching"
          v-tip="'打开 WeGame 启动云顶之弈独立客户端'"
          @click="emit('tft')"
        >
          云顶之弈
        </button>
      </div>
    </div>

    <div class="hint">
      <i class="hint__dot" :class="{ on: found }" />
      <span class="hint__t" :title="hintTitle">{{ hint }}</span>
      <button
        type="button"
        class="hint__btn"
        :disabled="rescanning"
        v-tip="'立即重新查找英雄联盟和云顶客户端（平时每隔几秒会自动找）'"
        @click="emit('rescan')"
      >
        {{ rescanning ? '扫描中…' : '重新扫描' }}
      </button>
      <button
        v-if="showAdmin"
        type="button"
        class="hint__btn is-warn"
        v-tip="'连接客户端、全局快捷键等需要管理员权限。点击以管理员身份重新启动'"
        @click="emit('admin')"
      >
        以管理员身份重启
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'

defineProps<{
  statusText: string
  hint: string
  hintTitle: string
  /** 已发现客户端（提示点变绿） */
  found: boolean
  wegameLaunching: boolean
  lolLaunching: boolean
  rescanning: boolean
  showAdmin: boolean
}>()
const emit = defineEmits<{
  wegame: []
  lol: []
  tft: []
  rescan: []
  admin: []
}>()
</script>

<style scoped>
.hl {
  position: absolute;
  left: 44px;
  top: 50%;
  transform: translateY(-50%);
  width: 460px;
  max-width: calc(100% - 88px);
  z-index: 6;
  --gold: var(--la-gold);
  --gold-l: #f0e6d2;
  --teal: #0ac8b9;
  --serif: 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
}
button {
  font: inherit;
  color: inherit;
  border: 0;
  padding: 0;
  background: none;
}
.st {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 3px;
  color: var(--gold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st__gem {
  flex: none;
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: var(--teal);
  box-shadow: 0 0 8px var(--teal);
}
.h1 {
  margin: 10px 0 0;
  font-family: var(--serif);
  font-size: 34px;
  font-weight: 700;
  letter-spacing: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: linear-gradient(180deg, #fff9ec 30%, #d9bf86);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.8));
}
.orn {
  position: relative;
  width: 240px;
  height: 9px;
  margin: 10px 0 8px;
}
.orn::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 4px;
  height: 1px;
  background: linear-gradient(90deg, var(--gold), rgba(200, 170, 110, 0.5) 60%, transparent);
}
.orn i {
  position: absolute;
  left: 0;
  top: 0;
  width: 7px;
  height: 7px;
  margin-top: 1px;
  transform: rotate(45deg);
  border: 1px solid var(--gold);
  background: #010a13;
}
.h2 {
  margin: 0;
  font-size: 13px;
  color: #a09b8c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.acts {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 270px;
  margin-top: 26px;
}
.hx,
.lk {
  position: relative;
  box-sizing: border-box;
  cursor: pointer;
  font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif;
  font-weight: 700;
  color: #cdbe91;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition:
    color 0.15s,
    box-shadow 0.15s;
}
/* 主按钮：客户端 primary 样式 */
.hx {
  height: 48px;
  overflow: visible;
  font-size: 16px;
  letter-spacing: 0.1em;
  text-indent: 0.1em;
  border: 2px solid transparent;
  background:
    linear-gradient(180deg, #1e2328, #1a1f24) padding-box,
    linear-gradient(180deg, #c8aa6e, #785a28) border-box;
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.6),
    0 6px 14px rgba(0, 0, 0, 0.55);
}
.hx b {
  font-weight: inherit;
}
.hx::before {
  content: '';
  position: absolute;
  inset: 3px;
  border: 1px solid rgba(200, 170, 110, 0.18);
  pointer-events: none;
}
.hx::after {
  content: '';
  position: absolute;
  left: 50%;
  top: -5px;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  transform: rotate(45deg);
  background: #0ac8b9;
  box-shadow:
    0 0 0 2px #1e2328,
    0 0 0 3px #c8aa6e,
    0 0 8px #0ac8b9;
}
.hx:hover:not(:disabled) {
  color: #f0e6d2;
  background:
    linear-gradient(180deg, #1e2d33, #1a2328) padding-box,
    linear-gradient(180deg, #f0e6d2, #c8aa6e) border-box;
  box-shadow:
    inset 0 0 14px rgba(10, 200, 185, 0.25),
    0 0 12px rgba(200, 170, 110, 0.35),
    0 6px 14px rgba(0, 0, 0, 0.55);
}
.hx:active:not(:disabled) {
  color: #a09b8c;
}
.hx:disabled {
  cursor: default;
  color: #5c5b57;
  background:
    linear-gradient(#1e2328, #1e2328) padding-box,
    linear-gradient(#5c5b57, #3c3c41) border-box;
}
.hx:disabled::after {
  background: #3c3c41;
  box-shadow:
    0 0 0 2px #1e2328,
    0 0 0 3px #5c5b57;
}

/* 次级按钮：客户端 secondary 样式，纯文字 */
.links {
  display: flex;
  gap: 10px;
}
.lk {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 8px;
  font-size: 13.5px;
  letter-spacing: 0.06em;
  border: 1px solid #785a28;
  background: rgba(30, 35, 40, 0.82);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45);
}
.lk:hover:not(:disabled) {
  color: #f0e6d2;
  border-color: #c8aa6e;
  background: linear-gradient(180deg, rgba(30, 45, 51, 0.9), rgba(26, 35, 40, 0.9));
  box-shadow:
    inset 0 0 10px rgba(10, 200, 185, 0.2),
    0 0 8px rgba(200, 170, 110, 0.25),
    0 4px 10px rgba(0, 0, 0, 0.45);
}
.lk:active:not(:disabled) {
  color: #a09b8c;
}
.lk:disabled {
  cursor: default;
  color: #5c5b57;
  border-color: #3c3c41;
}

.hint {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 26px;
  font-size: 12.5px;
  color: #a09b8c;
  white-space: nowrap;
  overflow: hidden;
}
.hint__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #5b5a56;
}
.hint__dot.on {
  background: #3ecf8e;
  box-shadow: 0 0 6px #3ecf8e;
}
.hint__t {
  overflow: hidden;
  text-overflow: ellipsis;
}
.hint__btn {
  flex: none;
  cursor: pointer;
  color: var(--teal);
}
.hint__btn:hover:not(:disabled) {
  text-decoration: underline;
}
.hint__btn.is-warn {
  color: #e0b35a;
}
</style>
