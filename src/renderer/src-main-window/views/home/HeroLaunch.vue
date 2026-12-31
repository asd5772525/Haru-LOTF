<template>
  <!-- 1.6.85：未连接首页横幅左侧：没有方框，字和按钮直接压在原画渐隐区上。
       主按钮 = 画师的海克斯按钮；英雄联盟 / 云顶之弈 = 徽章 + 文字（悬停光环） -->
  <div class="hl">
    <div class="st" :title="hintTitle"><i class="st__gem" />{{ statusText }}</div>
    <h1 class="h1">召唤师，欢迎回来</h1>
    <div class="orn" aria-hidden="true"><i /></div>
    <p class="h2">启动后自动连接，连上后点核心开始匹配</p>

    <div class="acts">
      <button
        type="button"
        class="hx"
        :style="hxVars"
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
          <span class="lk__b" :style="{ backgroundImage: `url(${entryLol})` }"
            ><i :style="ring"
          /></span>
          {{ lolLaunching ? '启动中…' : '英雄联盟' }}
        </button>
        <button
          type="button"
          class="lk"
          :disabled="wegameLaunching"
          v-tip="'打开 WeGame 启动云顶之弈独立客户端'"
          @click="emit('tft')"
        >
          <span class="lk__b" :style="{ backgroundImage: `url(${entryTft})` }"
            ><i :style="ring"
          /></span>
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

import entryLol from '@main-window/assets/home/entry-lol.webp'
import entryRing from '@main-window/assets/home/entry-ring-hover.webp'
import entryTft from '@main-window/assets/home/entry-tft.webp'
import playDisabled from '@main-window/assets/home/home-play-disabled.webp'
import playNormal from '@main-window/assets/home/home-play-normal.webp'
import playPressed from '@main-window/assets/home/home-play-pressed.webp'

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
// 1.6.85：画师按钮（三段拼接：左右帽各 120@2x，中段干净写字）
const hxVars = {
  '--pn': `url(${playNormal})`,
  '--pp': `url(${playPressed})`,
  '--pd': `url(${playDisabled})`
}
const ring = { backgroundImage: `url(${entryRing})` }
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
  --gold: var(--la-gold, #c8aa6e);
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
  align-items: center;
  gap: 22px;
  margin-top: 24px;
}
/* 主按钮：画师素材三段拼接（560×120@2x，左右帽各 120） */
.hx {
  flex: none;
  width: 300px;
  height: 56px;
  box-sizing: border-box;
  padding: 0 0 0 10px;
  text-align: center;
  cursor: pointer;
  border: solid transparent;
  border-width: 0 56px;
  border-image: var(--pn) 0 120 fill / 0 56px stretch;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6));
}
.hx b {
  display: block;
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 4px;
  color: var(--gold-l);
  text-shadow: 0 1px 4px #000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hx:hover:not(:disabled) {
  filter: brightness(1.18) drop-shadow(0 0 10px rgba(10, 200, 185, 0.55))
    drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6));
}
.hx:active:not(:disabled) {
  border-image-source: var(--pp);
}
.hx:active:not(:disabled) b {
  transform: translateY(1px);
}
.hx:disabled {
  cursor: default;
  border-image-source: var(--pd);
}
.hx:disabled b {
  color: #a09b8c;
}

.links {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lk {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  font-family: var(--serif);
  font-size: 14px;
  letter-spacing: 2px;
  color: #cdbe91;
  white-space: nowrap;
}
.lk__b {
  position: relative;
  flex: none;
  width: 34px;
  height: 34px;
  background: center / 100% 100% no-repeat;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.6));
}
.lk__b i {
  position: absolute;
  inset: -3px;
  background: center / 100% 100% no-repeat;
  opacity: 0;
  transition: opacity 0.2s;
}
.lk:hover:not(:disabled) {
  color: var(--gold-l);
}
.lk:hover:not(:disabled) .lk__b i {
  opacity: 1;
}
.lk:disabled {
  color: #5b5a56;
  cursor: default;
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
