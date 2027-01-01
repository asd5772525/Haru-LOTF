<template>
  <header class="top">
    <div class="who">
      <div class="who__avatar">
        <LcuImage v-if="me" :src="profileIconUri(me.profileIconId)" class="who__icon" />
        <span v-else class="who__icon who__icon--empty" />
        <span v-if="me" class="who__lv">{{ me.summonerLevel }}</span>
      </div>
      <div class="who__body">
        <div class="who__name">
          <template v-if="me">
            <StreamerModeMaskedText>{{ me.gameName }}</StreamerModeMaskedText>
            <small>#{{ me.tagLine }}</small>
          </template>
          <template v-else>等候召唤师</template>
        </div>
        <div v-if="lcs.isConnected" ref="statusEl" class="who__status">
          <button
            class="avail"
            :class="`is-${availability?.tone ?? 'off'}`"
            @click="statusOpen = !statusOpen"
          >
            <i class="dot" />{{ availability?.label ?? '状态' }} ▾
          </button>
          <button class="sig" @click="statusOpen = !statusOpen">
            {{ lcs.chat.me?.statusMessage ? `「${lcs.chat.me.statusMessage}」` : '写个签名' }}
          </button>
          <div v-if="statusOpen" class="pop">
            <div class="pop__title">在线状态</div>
            <button
              v-for="a in HUB_AVAILABILITY_SELECTABLE"
              :key="a.value"
              class="pop__item"
              :class="{ 'is-on': lcs.chat.me?.availability === a.value }"
              @click="setAvailability(a.value)"
            >
              <i class="dot" :class="`is-${a.tone}`" />{{ a.label }}
            </button>
            <div class="pop__title">签名</div>
            <div class="pop__msg">
              <input
                v-model="statusMsg"
                maxlength="60"
                placeholder="好友能看到"
                @keydown.enter="saveStatusMsg"
              />
              <button @click="saveStatusMsg">保存</button>
            </div>
          </div>
        </div>
        <div v-else class="who__hint">{{ disconnectedHint }}</div>
      </div>
    </div>

    <div ref="regionEl" class="region">
      <button class="region__btn" @click="regionMenu = !regionMenu">
        <img :src="crest" alt="" class="region__crest" />
        <span class="region__txt">
          <b>{{ theme.name }}</b>
          <small
            >{{ theme.place }} ·
            {{ hubRegionPref === 'auto' ? '跟随英雄' : '手动 · 换英雄后恢复' }}</small
          >
        </span>
        ▾
      </button>
      <div v-if="regionMenu" class="pop pop--region">
        <button
          class="pop__item"
          :class="{ 'is-on': hubRegionPref === 'auto' }"
          @click="setRegion('auto')"
        >
          跟随英雄出身
        </button>
        <div class="pop__grid">
          <button
            v-for="k in REGION_KEYS"
            :key="k"
            class="pop__item"
            :class="{ 'is-on': hubRegionPref === k }"
            @click="setRegion(k)"
          >
            <img :src="regionEmblem(k, true)" alt="" class="pop__ico" />{{ REGION_THEMES[k].name }}
          </button>
        </div>
      </div>
    </div>

    <div class="top__right">
      <div class="toggles">
        <button
          class="tg"
          :class="{ 'is-on': ags.settings.autoAcceptEnabled }"
          @click="toggleAccept"
        >
          <span class="tg__t" />自动接受
        </button>
        <button class="tg" :class="{ 'is-on': !ass.temporarilyDisabled }" @click="toggleSelect">
          <span class="tg__t" />自动选人
        </button>
      </div>
      <div class="sysline">
        <span>{{ clockDate }} {{ clock }}</span>
        <span :class="update.cls">{{ update.text }}</span>
        <button class="sysline__voice" @click="cycleVoice">语音 · {{ voiceLabel }}</button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AutoSelectRenderer } from '@renderer-shared/shards/auto-select'
import { useAutoSelectStore } from '@renderer-shared/shards/auto-select/store'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { formatLogTime } from '@shared/haru/haru-log'
import { regionEmblem } from '@main-window/components/region/emblems'
import { HUB_AVAILABILITY_SELECTABLE, availabilityLabel } from '@shared/haru/hub'
import { REGION_KEYS, REGION_THEMES, type RegionTheme } from '@shared/haru/hub-regions'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import type { AvailabilityType } from '@shared/http-api-axios-helper/league-client/chat'
import { onClickOutside } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { pushLog } from '@main-window/composables/haru-log'
import { hubRegionPref, voiceLevel } from '@main-window/composables/haru-prefs'
import { setHubRegionPref, useObtainedChampion } from '@main-window/composables/hub-region'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { errText } from './hub-utils'

const props = defineProps<{
  theme: RegionTheme
  /** 当前城邦徽记图 */
  crest: string
  /** 时钟（父组件每秒更新） */
  now: number
}>()

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ags = useAutoGameflowStore()
const gameflow = useInstance(AutoGameflowRenderer)
const ass = useAutoSelectStore()
const autoSelect = useInstance(AutoSelectRenderer)
const sus = useSelfUpdateStore()
const message = useMessage()

// ===== 时钟 =====
const clock = computed(() => formatLogTime(props.now))
const clockDate = computed(() => {
  const d = new Date(props.now)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
})

// ===== 身份 / 在线状态 =====
// 1.6.97：只开着云顶客户端时不再让人去启动 WeGame
const { status: tftStatus } = useTftClientStatus()
const disconnectedHint = computed(() =>
  tftStatus.value?.clientActive ? '云顶客户端已连接' : '点左上角 HARU 启动 WeGame'
)
const me = computed(() => (lcs.isConnected ? lcs.summoner.me : null))
const availability = computed(() =>
  lcs.isConnected ? availabilityLabel(lcs.chat.me?.availability) : null
)
const statusOpen = ref(false)
const statusEl = ref<HTMLElement>()
onClickOutside(statusEl, () => (statusOpen.value = false))
const statusMsg = ref('')
watch(
  () => lcs.chat.me?.statusMessage,
  (m) => (statusMsg.value = m ?? ''),
  { immediate: true }
)
const setAvailability = async (v: AvailabilityType) => {
  try {
    await lc.api.chat.changeAvailability(v)
    pushLog('STATUS', `在线状态 → ${availabilityLabel(v)?.label ?? v}`, 'info')
  } catch (e) {
    message.warning(`修改在线状态失败：${errText(e)}`)
  }
  statusOpen.value = false
}
const saveStatusMsg = async () => {
  try {
    await lc.api.chat.setChatStatusMessage(statusMsg.value.trim())
    message.success('签名已更新')
    statusOpen.value = false
  } catch (e) {
    message.warning(`修改签名失败：${errText(e)}`)
  }
}

// ===== 开关 =====
const toggleAccept = async () => {
  await gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)
  pushLog('AUTO', ags.settings.autoAcceptEnabled ? '自动接受已打开' : '自动接受已关闭', 'info')
}
const toggleSelect = () => autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)

// ===== 系统 =====
const update = computed(() => {
  const p = sus.updateProgressInfo
  if (p?.phase === 'downloading') {
    const v = Math.round(Math.min(1, Math.max(0, p.downloadingProgress)) * 100)
    return { text: `DOWNLOADING ${v}%`, progress: v, cls: 'teal' }
  }
  if (p?.phase === 'waiting-for-restart') return { text: '重启以更新', progress: 100, cls: 'gold' }
  if (p?.phase === 'download-failed') return { text: '下载失败', progress: null, cls: 'bad' }
  if (sus.releaseInfo?.isNew)
    return { text: `NEW ${sus.releaseInfo.version}`, progress: null, cls: 'gold' }
  return { text: 'UP TO DATE', progress: null, cls: '' }
})
const voiceLabel = computed(
  () => VOICE_LEVELS.find((l) => l.value === voiceLevel.value)?.label ?? '适中'
)
const cycleVoice = () => {
  const i = VOICE_LEVELS.findIndex((l) => l.value === voiceLevel.value)
  voiceLevel.value = VOICE_LEVELS[(i + 1) % VOICE_LEVELS.length].value
}

// ===== 城邦选择 =====
const obtainedChamp = useObtainedChampion()
const regionMenu = ref(false)
const regionEl = ref<HTMLElement>()
onClickOutside(regionEl, () => (regionMenu.value = false))
const setRegion = (k: string) => {
  setHubRegionPref(k, obtainedChamp.value)
  regionMenu.value = false
}
</script>

<style scoped src="./hub-common.css"></style>
<style scoped>
/* ===== 顶部 ===== */
.top {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 10px;
  height: 56px;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  z-index: 30;
}
.who {
  position: relative;
  box-sizing: border-box;
  /* 1.6.83：不画框，字直接写在场景上 */
  text-shadow:
    0 1px 3px #000,
    0 0 10px rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 6px;
  min-width: 250px;
}
.who__avatar {
  position: relative;
  width: 44px;
  height: 44px;
  flex: none;
}
.who__icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 2px solid var(--rg-accent2);
  display: block;
  object-fit: cover;
}
.who__icon--empty {
  background: rgba(255, 255, 255, 0.08);
}
.who__lv {
  position: absolute;
  left: 50%;
  bottom: -7px;
  transform: translateX(-50%);
  font-size: 10px;
  padding: 0 5px;
  background: #0b0b0e;
  border: 1px solid var(--rg-accent2);
  color: var(--rg-accent2);
}
.who__name {
  font-size: 15px;
  font-weight: 700;
}
.who__name small {
  margin-left: 4px;
  opacity: 0.6;
  font-weight: 400;
}
.who__status {
  position: relative;
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 3px;
  font-size: 12px;
}
.who__hint {
  font-size: 12px;
  opacity: 0.7;
}
.avail,
.sig {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--rg-ink);
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 10px;
  cursor: pointer;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 4px;
  background: #888;
}
.is-ok .dot,
.dot.is-ok {
  background: #4ade80;
}
.is-warn .dot,
.dot.is-warn {
  background: #fbbf24;
}
.is-bad .dot,
.dot.is-bad {
  background: #f87171;
}
.is-dim .dot,
.dot.is-dim {
  background: #93c5fd;
}
.pop {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 220px;
  padding: 8px;
  background: rgba(10, 10, 14, 0.96);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  border-radius: 6px;
  z-index: 20;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
}
.pop__title {
  font-size: 11px;
  opacity: 0.6;
  margin: 4px 4px;
}
.pop__item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--rg-ink);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.pop__item:hover,
.pop__item.is-on {
  background: color-mix(in srgb, var(--rg-accent) 22%, transparent);
}
.pop__msg {
  display: flex;
  gap: 4px;
}
.pop__msg input {
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: var(--rg-ink);
  font-size: 12px;
  padding: 3px 6px;
}
.pop__msg button {
  border: 0;
  background: var(--rg-accent);
  color: #111;
  font-size: 12px;
  padding: 0 8px;
  cursor: pointer;
}
.pop--region {
  left: auto;
  right: 0;
  width: 260px;
}
.pop__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  margin-top: 4px;
}
.region {
  position: relative;
  margin-left: auto;
}
.region__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  background: none;
  border: 0;
  text-shadow:
    0 1px 3px #000,
    0 0 10px rgba(0, 0, 0, 0.8);
  color: var(--rg-ink);
  cursor: pointer;
  font-size: 11px;
}
.pop__ico {
  width: 14px;
  height: 14px;
  margin-right: 5px;
  vertical-align: -2px;
  opacity: 0.85;
}
.region__crest {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.region__txt {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.25;
}
.region__txt b {
  font-size: 14px;
  letter-spacing: 0.12em;
  color: var(--rg-accent2);
}
.region__txt small {
  opacity: 0.65;
}
.top__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}
.toggles {
  display: flex;
  gap: 14px;
}
.tg {
  display: flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: 0;
  color: var(--rg-ink);
  font-size: 12px;
  cursor: pointer;
}
.tg__t {
  width: 28px;
  height: 15px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.18);
  position: relative;
  transition: background 0.2s;
}
.tg__t::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #ddd;
  transition: left 0.2s;
}
.tg.is-on .tg__t {
  background: var(--rg-accent);
}
.tg.is-on .tg__t::after {
  left: 15px;
  background: #fff;
}
.sysline {
  display: flex;
  gap: 10px;
  font-size: 10px;
  opacity: 0.8;
  text-shadow: 0 1px 3px #000;
}
.toggles {
  text-shadow: 0 1px 3px #000;
}
.sysline .gold {
  color: var(--rg-accent2);
}
.sysline .teal {
  color: var(--rg-accent);
}
.sysline .bad {
  color: #ff7b7b;
}
.sysline__voice {
  background: none;
  border: 0;
  color: inherit;
  font-size: 10px;
  cursor: pointer;
  padding: 0;
}
</style>
