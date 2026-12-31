<template>
  <!-- Haru 菜单：状态一眼看 + 设置和零散的常用操作（设置只有这一个入口）。1.6.81 起挂回左上角 Haru 图标（B8 稿） -->
  <div class="hm" :class="{ 'hm--right': anchor === 'right' }" role="menu" @keydown.esc.stop="emit('close')">
    <div class="hm__head">
      <img :src="logo" alt="" class="hm__logo" />
      <div class="min-w-0 flex-1">
        <div class="hm__name">Haru <small>LOTF</small></div>
        <div class="hm__ver" :title="`版本 ${version} · 自用精简版`">版本 {{ version }} · 自用精简版</div>
      </div>
      <button v-if="newVersion" type="button" class="hm__new" @click="act('release')">
        有新版本 {{ newVersion }}
      </button>
    </div>

    <div class="hm__status">
      <div class="hm__srow">
        <span>英雄联盟客户端</span><span class="hm__sval"><i class="dot" :class="lcu.light" />{{ lcu.text }}</span>
      </div>
      <div class="hm__srow">
        <span>云顶客户端</span><span class="hm__sval"><i class="dot" :class="tft.light" />{{ tft.text }}</span>
      </div>
      <div class="hm__srow">
        <span>自动接受</span>
        <span class="hm__sval" :class="autoAccept.on ? 'is-on' : 'is-off'">{{ autoAccept.text }}</span>
      </div>
    </div>

    <button type="button" class="hm__item" role="menuitem" @click="act('home')">
      <NIcon class="hm__ic"><HomeIcon /></NIcon><span class="hm__label">回到首页 · 启动 WeGame</span>
    </button>
    <div class="hm__sep" />
    <button type="button" class="hm__item hm__item--primary" role="menuitem" @click="act('settings')">
      <NIcon class="hm__ic"><SettingsIcon /></NIcon><span class="hm__label">设置</span><kbd class="hm__kbd">Ctrl ,</kbd>
    </button>
    <div class="hm__sep" />
    <button type="button" class="hm__item" role="menuitem" :disabled="checking" @click="act('check')">
      <NIcon class="hm__ic"><ArrowSyncIcon /></NIcon><span class="hm__label">{{ checking ? '正在检查…' : '检查更新' }}</span>
      <span v-if="newVersion" class="hm__meta hm__meta--gold">{{ newVersion }} 可下载</span>
    </button>
    <button type="button" class="hm__item" role="menuitem" @click="act('whats-new')">
      <NIcon class="hm__ic"><ListIcon /></NIcon><span class="hm__label">更新内容</span>
    </button>
    <div class="hm__sep" />
    <button type="button" class="hm__item" role="menuitem" @click="act('self-check')">
      <NIcon class="hm__ic"><ShieldCheckIcon /></NIcon><span class="hm__label">自检与诊断</span>
      <i v-if="selfCheckFailed" class="hm__red" />
    </button>
    <button type="button" class="hm__item" role="menuitem" :disabled="exporting" @click="act('export')">
      <NIcon class="hm__ic"><DownloadIcon /></NIcon><span class="hm__label">{{ exporting ? '正在导出…' : '导出诊断包' }}</span>
      <span class="hm__meta">发给我排查</span>
    </button>
    <button type="button" class="hm__item" role="menuitem" @click="act('reconnect')">
      <NIcon class="hm__ic"><PlugIcon /></NIcon><span class="hm__label">重新连接客户端</span>
    </button>
    <div class="hm__sep" />
    <button type="button" class="hm__item" role="menuitem" @click="act('about')">
      <NIcon class="hm__ic"><InfoIcon /></NIcon><span class="hm__label">关于 Haru</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import logo from '@renderer-shared/assets/icon/haru-lotf.webp'
import {
  ArrowDownload24Regular as DownloadIcon,
  ArrowSync24Regular as ArrowSyncIcon,
  Home24Regular as HomeIcon,
  Info24Regular as InfoIcon,
  PlugConnected24Regular as PlugIcon,
  Settings24Regular as SettingsIcon,
  ShieldCheckmark24Regular as ShieldCheckIcon,
  TextBulletListLtr24Regular as ListIcon
} from '@vicons/fluent'
import { NIcon } from 'naive-ui'

export type HaruMenuAction =
  | 'home'
  | 'settings'
  | 'check'
  | 'whats-new'
  | 'self-check'
  | 'export'
  | 'reconnect'
  | 'about'
  | 'release'

defineProps<{
  /** 菜单挂在哪边：right = 「我的」旁的 ▾（1.6.38） */
  anchor?: 'left' | 'right'
  version: string
  newVersion: string | null
  lcu: { light: string; text: string }
  tft: { light: string; text: string }
  autoAccept: { on: boolean; text: string }
  checking?: boolean
  exporting?: boolean
  selfCheckFailed?: boolean
}>()

const emit = defineEmits<{ close: []; action: [HaruMenuAction] }>()
const act = (a: HaruMenuAction) => emit('action', a)
</script>

<style scoped>
.hm {
  position: absolute;
  top: calc(100% + 6px);
  left: 10px;
  z-index: 200;
  width: 300px;
  padding: 12px 0 8px;
  border-radius: 4px;
  border: 1px solid rgba(200, 170, 110, 0.55);
  background:
    var(--hx-dots),
    linear-gradient(180deg, #111a2b, #0a0f1a);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.6);
  color: #ece6d6;
  -webkit-app-region: no-drag;
  animation: hm-in 0.14s ease-out;
}
@keyframes hm-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
.hm--right {
  left: auto;
  right: 0;
}
.hm__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px 10px;
}
.hm__logo {
  width: 34px;
  height: 34px;
}
.hm__name {
  font-weight: 700;
  font-size: 15px;
  color: #ecd8a8;
}
.hm__name small {
  margin-left: 4px;
  font-size: 10px;
  letter-spacing: 3px;
  color: #8c8778;
}
.hm__ver,
.hm__label,
.hm__meta {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hm__label {
  flex: 1;
  min-width: 0;
}
.hm__ver {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.6);
}
.hm__new {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 8px;
  border: 1px solid rgba(200, 170, 110, 0.55);
  background: rgba(200, 170, 110, 0.1);
  color: #ecd8a8;
  font-size: 12px;
  cursor: pointer;
}
.hm__status {
  margin: 0 12px 8px;
  padding: 8px 10px;
  border-radius: 3px;
  border: 1px solid rgba(200, 170, 110, 0.14);
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.65);
}
.hm__srow {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.hm__sval {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #ece6d6;
  white-space: nowrap;
}
.hm__sval.is-on {
  color: #0ac8b9;
}
.hm__sval.is-off {
  color: rgba(236, 230, 214, 0.55);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #666;
}
.dot.ok {
  background: #3ecf8e;
  box-shadow: 0 0 6px rgba(62, 207, 142, 0.6);
}
.dot.warn {
  background: var(--la-gold, #c8aa6e);
}
.dot.bad {
  background: #f05252;
}
.hm__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: calc(100% - 12px);
  margin: 0 6px;
  padding: 8px 10px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.hm__item:hover:not(:disabled),
.hm__item:focus-visible {
  background: rgba(200, 170, 110, 0.1);
  outline: none;
}
.hm__item:disabled {
  opacity: 0.6;
  cursor: default;
}
.hm__item--primary {
  background: rgba(200, 170, 110, 0.06);
}
.hm__item:hover:not(:disabled) {
  box-shadow: inset 2px 0 0 var(--la-gold, #c8aa6e);
}
.hm__ic {
  font-size: 17px;
  color: var(--la-gold, #c8aa6e);
}
.hm__kbd {
  font-family: inherit;
  font-size: 12px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(200, 170, 110, 0.4);
  color: #f1dc9a;
}
.hm__meta {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.5);
}
.hm__meta--gold {
  color: #ecd8a8;
}
.hm__red {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f05252;
}
.hm__sep {
  height: 1px;
  margin: 5px 0;
  background: rgba(200, 170, 110, 0.12);
}
</style>
