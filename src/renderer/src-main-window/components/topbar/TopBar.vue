<template>
  <header ref="barEl" class="topbar" :class="{ 'is-mac': as.isMacOS }">
    <button v-tip="'设置\n外观、自动化、快捷键等全部设置'" class="brand" @click="openSettingsModal()">
      <img :src="logo" alt="" />
      <i class="brand__gear" aria-hidden="true">⚙</i>
      <span>HARU</span>
    </button>

    <!-- 两个世界 -->
    <nav class="worlds">
      <button
        v-for="w in WORLDS"
        :key="w.key"
        class="worlds__item"
        :class="{ 'is-on': currentWorld === w.key }"
        v-tip="{ title: w.name, body: w.tip }"
        @click="goWorld(w.key)"
      >
        {{ w.name }}
        <i v-if="liveWorld === w.key && currentWorld !== w.key" class="worlds__live" />
      </button>
    </nav>

    <!-- 识别条：每个客户端一个灯，文字写当前阶段；点击打开诊断卡 -->
    <button ref="stripEl" class="strip" @click.stop="toggleDiag('strip')">
      <span v-tip="lcuTip" class="strip__item"
        ><i class="dot" :class="lcuState.light" /><span class="strip__long">英雄联盟</span
        ><span class="strip__short">LOL</span>&nbsp;{{ lcuState.text }}</span
      >
      <span class="strip__sep" />
      <span v-tip="tftTip" class="strip__item"
        ><i class="dot" :class="tftState.light" />云顶&nbsp;{{ tftState.text }}</span
      >
    </button>

    <div class="spacer" />

    <!-- 复活倒计时 -->
    <div v-if="rts.settings.enabled && rts.info.isDead" class="pill pill--warn">
      复活 {{ Math.ceil(rts.info.timeLeft) }} 秒
    </div>

    <!-- 常用开关 -->
    <div ref="aaEl" class="aa">
      <button
        v-tip="autoAcceptTip"
        class="pill aa__pill"
        :class="{ 'is-on': ags.settings.autoAcceptEnabled, 'pill--warn': autoAcceptBlocked }"
        @click="gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)"
      >
        <b class="switch" />自动接受
      </button>
      <button
        v-tip="'自动接受诊断\n哪一环没准备好、上次为什么没接上'"
        class="aa__caret"
        :class="{ 'is-open': diagFrom === 'aa', 'is-warn': autoAcceptBlocked || lastFailed }"
        @click.stop="toggleDiag('aa')"
      >
        <svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
      </button>
    </div>
    <template v-if="currentWorld === 'tft' || liveWorld === 'tft'">
      <button
        class="pill"
        :class="{ 'is-on': tows.settings.autoShowInTft }"
        v-tip="{ title: '自动小窗', body: '进入云顶对局时自动打开置顶小窗（游戏需用无边框模式）' }"
        @click="wm.tftOverlayWindow.setAutoShowInTft(!tows.settings.autoShowInTft)"
      >
        <b class="switch" />自动小窗
      </button>
      <button
        class="pill pill--action"
        :class="{ 'is-on': tows.show }"
        v-tip="{
          title: tows.show ? '收起小窗' : '打开小窗',
          body: '在游戏上方置顶显示当前阵容和拿牌提醒，只显示、不点击。',
          kbd: 'Alt+Shift+T'
        }"
        @click="wm.tftOverlayWindow.toggle()"
      >
        {{ tows.show ? '收起小窗' : '打开小窗' }}
      </button>
    </template>
    <button
      v-else-if="currentWorld === 'aram'"
      class="pill"
      :class="{ 'is-on': !ass.temporarilyDisabled }"
      v-tip="{ title: '自动选人', body: '按「设置 → 自动化 → 自动选择」里的配置自动选英雄 / 换替补席' }"
      @click="autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)"
    >
      <b class="switch" />自动选人
    </button>

    <!-- 我的 -->
    <button
      v-tip="{ title: '我的', body: '战绩、对局、客户端工具' }"
      class="me"
      :class="{ 'is-on': isMeRoute }"
      @click="goMe"
    >
      <LcuImage
        v-if="lcs.summoner.me"
        class="me__avatar"
        :src="profileIconUri(lcs.summoner.me.profileIconId)"
      />
      <!-- 没连客户端时显示通用头像，不再和左上角的 Haru 图标（设置）重复 -->
      <span v-else class="me__avatar me__avatar--empty">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.2 0-8 2.1-8 5v1.5h16V19c0-2.9-3.8-5-8-5Z" />
        </svg>
      </span>
      <span class="me__text">
        <StreamerModeMaskedText>
          <template #masked>我的</template>
          <span>{{ lcs.summoner.me?.gameName ?? '我的' }}</span>
        </StreamerModeMaskedText>
        <small>{{ lcs.isConnected ? '已连接 · 战绩 · 工具' : '战绩 · 工具' }}</small>
      </span>
      <i class="me__dot" :class="{ 'is-off': !lcs.isConnected }" />
    </button>

    <AutoAcceptDiagCard
      v-if="diagFrom"
      :style="diagStyle"
      :status="tftStatus"
      :on="ags.settings.autoAcceptEnabled"
      :delay="ags.settings.autoAcceptDelaySeconds"
      :lcu-connected="lcs.isConnected"
      :lcu-connecting="!!lcs.isInConnectionLoop"
      :lcu-phase="lcs.gameflow.phase"
      :arrow-left="diagArrow"
      @toggle="gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)"
      @settings="openAutomationSettings"
    />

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
import { toast } from '@renderer-shared/components/haru-hints/toast'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { onClickOutside, useEventListener, useIntervalFn } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useMainWindowAppContext } from '@main-window/context'
import { worldOfGameMode } from '@main-window/views/aram/modes'

import CommonButtons from '../titlebar/CommonButtons.vue'
import TrafficButtons from '../titlebar/TrafficButtons.vue'
import AutoAcceptDiagCard from './AutoAcceptDiagCard.vue'
import { explainAcceptFailure, hms, lcuLight, tftLight } from './hint-status'
import { ME_ROUTE_NAMES, type World, emptyLiveWorldNav, liveWorldNav, rememberWorld } from './world'

const WORLDS: { key: World | 'events'; name: string; tip: string }[] = [
  { key: 'aram', name: '海克斯大乱斗', tip: '胜率榜、英雄出装；进入选人会自动切过来' },
  { key: 'tft', name: '云顶之弈', tip: '阵容、我的阵容、英雄强化、工具资料；进入云顶会自动切过来' },
  { key: 'events', name: '资讯活动', tip: '热点活动（白嫖标注）、客户端领取、版本资讯（大乱斗 / 云顶分开看）' }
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
  // 进程开着就算（大厅状态读不到也照样切到云顶页）
  return !!st?.clientActive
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

/**
 * 进入大乱斗 / 云顶房间（客户端里选好模式、开始组队）时，自动切到对应页面。
 * 只在「正在玩的模式」变化的那一刻切一次，之后用户自己切走不会被反复拉回。
 * 对局结束后（持续 5 秒没有正在玩的模式，避免阶段切换时的空档误判）回到切换前的页面。
 */
let navState = emptyLiveWorldNav()
let returnTimer: ReturnType<typeof setTimeout> | null = null
const applyLiveWorld = (w: World | null, prev: World | null | undefined) => {
  const r = liveWorldNav(w, prev, { world: currentWorld.value, fullPath: route.fullPath }, navState)
  navState = r.state
  if (!r.go) return
  if ('world' in r.go) {
    rememberWorld(r.go.world)
    void router.replace({ name: r.go.world })
  } else {
    void router.replace(r.go.path)
  }
}
watch(
  liveWorld,
  (w, prev) => {
    if (returnTimer) {
      clearTimeout(returnTimer)
      returnTimer = null
    }
    if (w) return applyLiveWorld(w, prev)
    if (!prev) return
    returnTimer = setTimeout(() => {
      returnTimer = null
      if (!liveWorld.value) applyLiveWorld(null, prev)
    }, 5000)
  },
  { immediate: true }
)
onBeforeUnmount(() => returnTimer && clearTimeout(returnTimer))
/** 云顶开着、自动接受开着，但接受要用的会话备不好（英雄联盟客户端没开） */
const autoAcceptBlocked = computed(() => {
  const st = tftStatus.value
  return (
    ags.settings.autoAcceptEnabled && !!st?.clientActive && !st.sessionReady && !st.lcuConnected
  )
})

const lastFailed = computed(
  () => !!tftStatus.value?.lastAcceptAt && !tftStatus.value.lastAcceptResult?.startsWith('ok')
)

const autoAcceptTip = computed(() => {
  const on = ags.settings.autoAcceptEnabled
  const delay = ags.settings.autoAcceptDelaySeconds
  const body = on
    ? `匹配到对局后${delay > 0 ? ` ${delay} 秒` : '立即'}替你点「接受」，大乱斗和云顶都生效。点击关闭。`
    : '开启后匹配到对局会自动点「接受」。点击开启。'
  const warn = autoAcceptBlocked.value ? '\n⚠ 英雄联盟客户端没开：云顶对局接不了' : ''
  return { title: `自动接受 · ${on ? '已开启' : '已关闭'}`, body: body + warn }
})

// 识别条
const lcuState = computed(() =>
  lcuLight(lcs.isConnected, !!lcs.isInConnectionLoop, lcs.gameflow.phase)
)
const tftState = computed(() => tftLight(tftStatus.value))
const LIGHT_TEXT = { ok: '已识别', warn: '开着，但状态读不到', off: '没打开', bad: '出错' } as const
const lcuTip = computed(() => ({
  title: `英雄联盟客户端 · ${LIGHT_TEXT[lcuState.value.light]}`,
  body: '点击查看自动接受诊断'
}))
const tftTip = computed(() => ({
  title: `云顶客户端 · ${LIGHT_TEXT[tftState.value.light]}`,
  body:
    tftState.value.light === 'warn'
      ? '云顶开着，但还没从日志读到大厅状态（进一次房间或匹配就能认出）。点击查看诊断'
      : '点击查看自动接受诊断'
}))

// 诊断卡：从识别条或自动接受旁的小箭头打开，挂在顶栏下面
const barEl = ref<HTMLElement>()
const stripEl = ref<HTMLElement>()
const aaEl = ref<HTMLElement>()
const diagFrom = ref<'strip' | 'aa' | null>(null)
const diagLeft = ref(0)
const diagArrow = ref(100)
const DIAG_W = 420
const placeDiag = () => {
  const anchor = diagFrom.value === 'strip' ? stripEl.value : aaEl.value
  const bar = barEl.value
  if (!anchor || !bar) return
  const ar = anchor.getBoundingClientRect()
  const br = bar.getBoundingClientRect()
  const w = Math.min(DIAG_W, br.width - 24)
  const center = ar.left + ar.width / 2 - br.left
  const left = Math.min(Math.max(12, center - w / 2), br.width - w - 12)
  diagLeft.value = left
  diagArrow.value = Math.min(Math.max(14, center - left - 6), w - 26)
}
const diagStyle = computed(() => ({ left: `${diagLeft.value}px`, right: 'auto' }))
const toggleDiag = (from: 'strip' | 'aa') => {
  diagFrom.value = diagFrom.value === from ? null : from
  if (diagFrom.value) placeDiag()
}
useEventListener(window, 'resize', () => diagFrom.value && placeDiag())
onClickOutside(barEl, () => (diagFrom.value = null))
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape') diagFrom.value = null
})
const openAutomationSettings = () => {
  diagFrom.value = null
  openSettingsModal('automation')
}

// 云顶自动接受后右下角轻提示（成功绿 / 失败红，点失败提示打开诊断卡）
watch(
  () =>
    tftStatus.value?.lastAcceptAt
      ? `${tftStatus.value.lastAcceptAt}|${tftStatus.value.lastAcceptResult}`
      : undefined,
  (v, old) => {
    if (!v || old === undefined || v === old) return
    const st = tftStatus.value!
    const r = st.lastAcceptResult ?? ''
    if (r.startsWith('ok')) {
      const cost =
        st.lastReadyCheckAt && st.lastAcceptAt! >= st.lastReadyCheckAt
          ? ` · 用时 ${((st.lastAcceptAt! - st.lastReadyCheckAt) / 1000).toFixed(1)} 秒`
          : ''
      toast({
        kind: 'success',
        key: 'tft-accept',
        title: '已接受云顶对局',
        sub: `${hms(st.lastAcceptAt!)}${cost}`
      })
    } else {
      toast({
        kind: 'error',
        key: 'tft-accept',
        title: `没接上：${explainAcceptFailure(r).reason}`,
        sub: '点这里看原因',
        duration: 5000,
        onClick: () => {
          diagFrom.value = 'aa'
          placeDiag()
        }
      })
    }
  }
)

// 英雄联盟客户端自动接受重试几次仍失败（主进程发 error-accept-match）：右下角红色提示，点开诊断卡
ipc.onEventVue('auto-gameflow-main', 'error-accept-match', (msg: string) => {
  toast({
    kind: 'error',
    key: 'lcu-accept',
    title: '没接上对局（英雄联盟客户端）',
    sub: msg ? `${String(msg).slice(0, 60)} · 点这里看原因` : '点这里看原因',
    duration: 5000,
    onClick: () => {
      diagFrom.value = 'aa'
      placeDiag()
    }
  })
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
.topbar {
  position: relative;
  z-index: 100;
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding-left: 16px;
  border-bottom: 1px solid var(--la-hairline);
  background: rgba(11, 11, 13, 0.6);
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
.brand {
  position: relative;
}
/* 悬停时在图标右下角露出小齿轮，提示「点这里进设置」 */
.brand__gear {
  position: absolute;
  left: 22px;
  top: 18px;
  font-style: normal;
  font-size: 11px;
  line-height: 1;
  color: var(--la-gold-1);
  opacity: 0;
  transition: opacity 0.15s;
  text-shadow: 0 0 3px #000;
}
.brand:hover .brand__gear {
  opacity: 1;
}

.brand img {
  width: 26px;
  height: 26px;
}

.worlds {
  display: flex;
  align-self: stretch;
  gap: var(--la-space-1);
}

/* 海克斯金·精修版：金色字 + 2px 金色下划线（贴顶栏底线） */
.worlds__item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 12px;
  margin-bottom: -1px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #9a9480;
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.15s,
    border-color 0.15s;
}

.worlds__item:hover {
  color: #e9d39a;
}

.worlds__item:focus-visible {
  outline: none;
  color: #f1dc9a;
  border-bottom-color: rgba(212, 175, 55, 0.5);
}

.worlds__item.is-on {
  color: #f1dc9a;
  border-bottom-color: #d4af37;
}

.worlds__live {
  position: absolute;
  top: 14px;
  right: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--la-teal);
  box-shadow: 0 0 6px var(--la-teal);
}

.strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--la-line);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(236, 230, 214, 0.85);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  min-width: 0;
  flex-shrink: 0;
  overflow: hidden;
}
.strip:hover {
  border-color: rgba(212, 175, 55, 0.4);
}
.strip__item {
  display: flex;
  align-items: center;
  min-width: 0;
}
.strip__sep {
  width: 1px;
  height: 12px;
  background: rgba(255, 255, 255, 0.15);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
  flex-shrink: 0;
}
.dot.ok {
  background: #4fd1a5;
  box-shadow: 0 0 6px #4fd1a5;
}
.dot.warn {
  background: #e8b64a;
  box-shadow: 0 0 6px #e8b64a;
}
.dot.off {
  background: #666;
}
.dot.bad {
  background: #e85a5a;
  box-shadow: 0 0 6px #e85a5a;
}

.aa {
  display: flex;
  align-items: center;
}
.aa__pill {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
  border-right: 0;
}
.aa__caret {
  display: grid;
  place-items: center;
  height: 28px;
  width: 22px;
  border: 1px solid var(--la-line);
  border-top-right-radius: 18px;
  border-bottom-right-radius: 18px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-dim);
  cursor: pointer;
}
.aa__caret svg {
  transition: transform 0.15s;
}
.aa__caret:hover,
.aa__caret.is-open {
  color: #f4dc8c;
}
.aa__caret.is-open svg {
  transform: rotate(180deg);
}
.aa__caret.is-warn {
  color: #e8b64a;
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(236, 230, 214, 0.7);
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

.strip__short {
  display: none;
}
.me__text,
.me__text small {
  white-space: nowrap;
}

/* 窄窗口：先收「我的」的文字，再缩短识别条和世界标签的间距，保证不换行、不挤成点 */
@media (max-width: 1320px) {
  .topbar {
    gap: 10px;
  }
  .me {
    padding-right: 8px;
  }
  .me__text {
    display: none;
  }
}

@media (max-width: 1180px) {
  .strip {
    gap: 6px;
    padding: 5px 9px;
  }
  .strip__long {
    display: none;
  }
  .strip__short {
    display: inline;
  }
  .worlds__item {
    padding: 0 8px;
  }
  .brand span {
    display: none;
  }
  .topbar {
    gap: 8px;
  }
}

@media (max-width: 900px) {
  .brand span,
  .me__text small {
    display: none;
  }
}
</style>
