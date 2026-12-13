<template>
  <header class="topbar" :class="{ 'is-mac': as.isMacOS }">
    <button class="brand" title="设置" @click="openSettingsModal()">
      <img :src="logo" alt="" />
      <span>HARU</span>
    </button>

    <!-- 两个世界 -->
    <nav class="worlds">
      <button
        v-for="w in WORLDS"
        :key="w.key"
        class="worlds__item"
        :class="{ 'is-on': currentWorld === w.key }"
        @click="goWorld(w.key)"
      >
        {{ w.name }}
        <i v-if="liveWorld === w.key && currentWorld !== w.key" class="worlds__live" />
      </button>
    </nav>

    <!-- 对局阶段 -->
    <div v-if="lcs.isConnected" class="rail">
      <template v-for="(step, i) in steps" :key="step">
        <span v-if="i" class="rail__bar" />
        <span class="rail__step" :class="{ 'is-done': i < stepIndex, 'is-now': i === stepIndex }"
          ><i />{{ step }}</span
        >
      </template>
    </div>
    <div v-else class="rail rail--off">
      {{ lcs.isInConnectionLoop ? '正在连接客户端…' : '未连接游戏客户端' }}
    </div>

    <div class="spacer" />

    <!-- 复活倒计时 -->
    <div v-if="rts.settings.enabled && rts.info.isDead" class="pill pill--warn">
      复活 {{ Math.ceil(rts.info.timeLeft) }} 秒
    </div>

    <!-- 常用开关 -->
    <button
      class="pill"
      :class="{ 'is-on': ags.settings.autoAcceptEnabled }"
      :title="autoAcceptTitle"
      @click="gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)"
    >
      <b class="switch" />自动接受
    </button>
    <template v-if="currentWorld === 'tft' || liveWorld === 'tft'">
      <button
        class="pill"
        :class="{ 'is-on': tows.settings.autoShowInTft }"
        title="进入云顶对局时自动打开置顶小窗（游戏需用无边框模式）"
        @click="wm.tftOverlayWindow.setAutoShowInTft(!tows.settings.autoShowInTft)"
      >
        <b class="switch" />自动小窗
      </button>
      <button
        class="pill pill--action"
        :class="{ 'is-on': tows.show }"
        title="打开 / 收起云顶置顶小窗（快捷键 Alt+Shift+T）"
        @click="wm.tftOverlayWindow.toggle()"
      >
        {{ tows.show ? '收起小窗' : '打开小窗' }}
      </button>
    </template>
    <button
      v-else-if="currentWorld === 'aram'"
      class="pill"
      :class="{ 'is-on': !ass.temporarilyDisabled }"
      title="按「自动化 → 自动选择」里的配置自动选英雄 / 换替补席"
      @click="autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)"
    >
      <b class="switch" />自动选人
    </button>

    <button class="help-btn" title="使用指南：每个功能在哪、怎么用" @click="openGuide(guideSectionForRoute)">
      ?
    </button>

    <!-- 我的 -->
    <button class="me" :class="{ 'is-on': isMeRoute }" @click="goMe">
      <LcuImage
        v-if="lcs.summoner.me"
        class="me__avatar"
        :src="profileIconUri(lcs.summoner.me.profileIconId)"
      />
      <img v-else class="me__avatar me__avatar--empty" :src="logo" alt="" />
      <span class="me__text">
        <StreamerModeMaskedText>
          <template #masked>我的</template>
          <span>{{ lcs.summoner.me?.gameName ?? '我的' }}</span>
        </StreamerModeMaskedText>
        <small>{{ lcs.isConnected ? '已连接 · 我的' : '战绩 · 工具 · 设置' }}</small>
      </span>
      <i class="me__dot" :class="{ 'is-off': !lcs.isConnected }" />
    </button>

    <CommonButtons />
    <TrafficButtons v-if="!as.isMacOS" class="traffic" />
  </header>
</template>

<script setup lang="ts">
import logo from '@renderer-shared/assets/icon/haru-lotf.png'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AutoSelectRenderer } from '@renderer-shared/shards/auto-select'
import { useAutoSelectStore } from '@renderer-shared/shards/auto-select/store'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useRespawnTimerStore } from '@renderer-shared/shards/respawn-timer/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TFT_CLIENT_NAMESPACE, type TftClientStatus } from '@shared/haru/tft-client'
import { useIntervalFn } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useMainWindowAppContext } from '@main-window/context'
import { worldOfGameMode } from '@main-window/views/aram/modes'

import { openGuide } from '../help/help-state'
import CommonButtons from '../titlebar/CommonButtons.vue'
import TrafficButtons from '../titlebar/TrafficButtons.vue'
import { ME_ROUTE_NAMES, type World, gameflowStepIndex, rememberWorld, worldSteps } from './world'

const WORLDS: { key: World | 'events'; name: string }[] = [
  { key: 'aram', name: '海克斯大乱斗' },
  { key: 'tft', name: '云顶之弈' },
  { key: 'events', name: '活动' }
]

const lcs = useLeagueClientStore()
const { openSettingsModal } = useMainWindowAppContext()
const as = useAppCommonStore()
const ags = useAutoGameflowStore()
const gameflow = useInstance(AutoGameflowRenderer)
const ass = useAutoSelectStore()
const autoSelect = useInstance(AutoSelectRenderer)
const tows = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)
const rts = useRespawnTimerStore()

const route = useRoute()
const router = useRouter()

const isMeRoute = computed(() => ME_ROUTE_NAMES.has(route.name as string))

/** 当前对局所在的世界（有对局时） */
// 云顶独立客户端连接状态（云顶 18.6 起不在英雄联盟客户端里，自动接受要连它自己的接口）
const ipc = useInstance(AkariIpcRenderer)
const tftStatus = shallowRef<TftClientStatus | null>(null)
useIntervalFn(
  async () => {
    try {
      tftStatus.value = await ipc.call<TftClientStatus>(TFT_CLIENT_NAMESPACE, 'getStatus')
    } catch {
      tftStatus.value = null
    }
  },
  3000,
  { immediateCallback: true }
)
// 云顶独立客户端状态（主进程读云顶客户端日志得到；英雄联盟客户端里看不到云顶）
const tftLive = computed(() => {
  const st = tftStatus.value
  return !!st?.clientActive && !!st.lobbyState
})

const liveWorld = computed(() => {
  const phase = lcs.gameflow.phase
  const lcuWorld =
    phase && phase !== 'None'
      ? worldOfGameMode(
          lcs.gameflow.session?.gameData?.queue?.gameMode ?? lcs.lobby.lobby?.gameConfig?.gameMode
        )
      : null
  // 英雄联盟客户端里正在大乱斗房间 / 对局 → 大乱斗；否则云顶客户端开着 → 云顶
  if (lcuWorld) return lcuWorld
  if (tftLive.value) return 'tft' as const
  return null
})

const currentWorld = computed<World | 'events' | null>(() => {
  if (route.name === 'aram') return 'aram'
  if (route.name === 'tft') return 'tft'
  if (route.name === 'events') return 'events'
  return null
})

/** 阶段轨跟着「正在玩的模式」走；没在对局里时跟着当前页 */
const railWorld = computed<World>(() => {
  if (liveWorld.value) return liveWorld.value
  return currentWorld.value === 'tft' ? 'tft' : 'aram'
})

/**
 * 进入大乱斗 / 云顶房间（客户端里选好模式、开始组队）时，自动切到对应页面。
 * 只在「正在玩的模式」变化的那一刻切一次，之后用户自己切走不会被反复拉回。
 */
watch(
  liveWorld,
  (w, prev) => {
    if (!w || w === prev) return
    if (currentWorld.value === w) return
    rememberWorld(w)
    void router.replace({ name: w })
  },
  { immediate: true }
)
const steps = computed(() => worldSteps(railWorld.value))
const stepIndex = computed(() => gameflowStepIndex(lcs.gameflow.phase, railWorld.value))

const LOBBY_STATE_TEXT: Record<string, string> = {
  Frontend: '主界面',
  SoloMode: '房间',
  SocialMode: '房间',
  Matchmaking: '匹配中',
  Reconnect: '重连',
  InGame: '对局中',
  EndOfGameInterstitial: '结算',
  EndOfGameSummary: '结算'
}

const autoAcceptTitle = computed(() => {
  const on = ags.settings.autoAcceptEnabled
  const delay = ags.settings.autoAcceptDelaySeconds
  const head = on
    ? `自动接受：已开启（点击关闭）\n匹配到对局后${delay > 0 ? ` ${delay} 秒` : '立即'}替你点「接受」，大乱斗和云顶都生效`
    : '自动接受：已关闭（点击开启）\n开启后匹配到对局会自动点「接受」'
  const st = tftStatus.value
  const tft = !st
    ? '云顶客户端：检测中'
    : st.logFile
      ? `云顶客户端：${st.clientActive ? `已识别（${LOBBY_STATE_TEXT[st.lobbyState ?? ''] ?? '大厅'}）` : '未运行'}`
      : '云顶客户端：还没找到（打开云顶后自动识别）'
  const last = st?.lastAcceptAt
    ? `上次云顶自动接受：${new Date(st.lastAcceptAt).toLocaleTimeString()} ${st.lastAcceptResult?.startsWith('ok') ? '成功' : '失败'}`
    : ''
  return [head, tft, last].filter(Boolean).join('\n')
})

// 云顶自动接受后在主窗口弹提示（成功 / 失败原因）
const message = useMessage()
watch(
  () =>
    tftStatus.value?.lastAcceptAt
      ? `${tftStatus.value.lastAcceptAt}|${tftStatus.value.lastAcceptResult}`
      : undefined,
  (v, old) => {
    if (!v || old === undefined || v === old) return
    const r = tftStatus.value?.lastAcceptResult ?? ''
    if (r.startsWith('ok')) message.success('云顶对局已自动接受', { duration: 4000 })
    else message.warning(`云顶自动接受失败：${r.replace(/^fail\s*/, '')}`, { duration: 6000 })
  }
)

/** 「?」按当前页面打开对应的指南分类 */
const guideSectionForRoute = computed(() => {
  if (currentWorld.value === 'aram') return 'aram'
  if (currentWorld.value === 'tft') return 'tft'
  if (currentWorld.value === 'events') return 'events'
  return 'start'
})

const goWorld = (w: World | 'events') => {
  if (w !== 'events') rememberWorld(w)
  void router.replace({ name: w })
}

const goMe = () => {
  if (!isMeRoute.value) void router.replace({ name: 'player-tabs' })
}
</script>

<style scoped>
.help-btn {
  -webkit-app-region: no-drag;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  margin-right: 6px;
  border-radius: 50%;
  border: 1px solid rgba(214, 178, 94, 0.5);
  background: transparent;
  color: #e9cf7f;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.help-btn:hover {
  background: rgba(214, 178, 94, 0.16);
}
.topbar {
  position: relative;
  z-index: 100;
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding-left: 16px;
  border-bottom: 1px solid var(--la-line);
  background: rgba(9, 10, 13, 0.72);
  backdrop-filter: blur(10px);
  -webkit-app-region: drag;
}

.topbar.is-mac {
  padding-left: calc(16px + var(--la-mac-titlebar-safe-left, 70px));
}

.topbar button,
.topbar :deep(.common-buttons),
.traffic {
  -webkit-app-region: no-drag;
}

.brand {
  border: 0;
  background: transparent;
  padding: 2px 6px;
  border-radius: 8px;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: background 0.15s;
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  font-size: 16px;
  letter-spacing: 1px;
  color: #fff;
}

.brand:hover {
  background: rgba(214, 178, 94, 0.14);
}

.brand img {
  width: 26px;
  height: 26px;
}

.worlds {
  display: flex;
  padding: 3px;
  border-radius: 11px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.03);
}

.worlds__item {
  position: relative;
  padding: 5px 16px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--la-dim);
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition:
    color 0.2s,
    background 0.2s;
}

.worlds__item:hover {
  color: var(--la-gold-1);
}

.worlds__item.is-on {
  color: var(--la-gold-1);
  background: linear-gradient(135deg, rgba(120, 92, 30, 0.6), rgba(60, 48, 18, 0.6));
  box-shadow: inset 0 0 0 1px rgba(212, 175, 55, 0.4);
}

.worlds__live {
  position: absolute;
  top: 4px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--la-teal);
  box-shadow: 0 0 6px var(--la-teal);
}

.rail {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
}

.rail--off {
  color: var(--la-dim);
}

.rail__step {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.3);
}

.rail__step i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
}

.rail__step.is-done {
  color: var(--la-dim);
}

.rail__step.is-done i {
  background: rgba(255, 255, 255, 0.35);
}

.rail__step.is-now {
  color: var(--la-teal);
  font-weight: 700;
}

.rail__step.is-now i {
  background: var(--la-teal);
  box-shadow: 0 0 0 4px rgba(63, 208, 194, 0.18);
}

.rail__bar {
  width: 18px;
  height: 1px;
  background: rgba(255, 255, 255, 0.15);
}

.spacer {
  flex: 1;
}

.pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 18px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-dim);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.pill--warn {
  cursor: default;
  color: var(--la-red);
  border-color: rgba(255, 107, 107, 0.4);
}

.switch {
  position: relative;
  width: 26px;
  height: 15px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.12);
  transition: background 0.2s;
}

.switch::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  transition:
    left 0.2s var(--la-ease-out),
    background 0.2s;
}

.pill.is-on {
  color: var(--la-color-text-primary);
  border-color: rgba(63, 208, 194, 0.35);
}

.pill.is-on .switch {
  background: rgba(63, 208, 194, 0.45);
}

.pill.is-on .switch::after {
  left: 13px;
  background: var(--la-teal);
}

.me {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 12px 3px 3px;
  border-radius: 20px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.03);
  color: inherit;
  cursor: pointer;
  max-width: 200px;
}

.me.is-on {
  border-color: rgba(212, 175, 55, 0.5);
}

.me__avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
}

.me__avatar--empty {
  object-fit: contain;
  background: rgba(16, 16, 19, 0.9);
}

.me__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  text-align: left;
  font-size: 12px;
  line-height: 1.25;
}

.me__text > :first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.me__text small {
  color: var(--la-dim);
  font-size: 11px;
}

.me__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #3cc17a;
  box-shadow: 0 0 6px #3cc17a;
}

.me__dot.is-off {
  background: #666;
  box-shadow: none;
}

@media (max-width: 1180px) {
  .rail {
    display: none;
  }
}

@media (max-width: 900px) {
  .brand span,
  .me__text small {
    display: none;
  }
}
</style>
