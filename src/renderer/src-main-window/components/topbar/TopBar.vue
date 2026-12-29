<template>
  <!-- 1.6.81 顶栏（B8 稿）：Haru 图标 + 双行字标（点开 Haru 菜单）· 页面导航 · 功能 + 搜索英雄 · 右侧状态与窗口按钮；底部一条随城邦变色的细色带。不放头像、不放铃铛 -->
  <header
    ref="barEl"
    class="topbar"
    :class="{ 'is-mac': as.isMacOS, 'is-narrow': narrow, 'is-tiny': tiny }"
    :style="{ '--band': regionAccent, '--band2': regionAccent2 }"
  >
    <button
      ref="menuBtnEl"
      v-tip="
        menuOpen
          ? null
          : { title: 'Haru 菜单', body: '回到首页 / 启动 WeGame、设置（Ctrl+,）、检查更新、自检与诊断' }
      "
      class="brand"
      :class="{ 'is-busy': wegameLaunching, 'is-open': menuOpen }"
      aria-haspopup="menu"
      :aria-expanded="menuOpen"
      aria-label="Haru 菜单"
      @click.stop="menuOpen = !menuOpen"
    >
      <img :src="logo" alt="" />
      <span class="brand__w"><b>Haru</b><s>LOTF</s></span>
      <i
        v-if="hasNewVersion || selfCheckFailed"
        class="brand__dot"
        :class="{ 'is-red': !hasNewVersion }"
        aria-hidden="true"
      />
    </button>
    <HaruMenu
      v-if="menuOpen"
      ref="menuEl"
      anchor="left"
      :version="as.version"
      :new-version="hasNewVersion ? (sus.releaseInfo?.version ?? null) : null"
      :lcu="lcuState"
      :tft="tftState"
      :auto-accept="autoAcceptMenu"
      :checking="sus.isCheckingUpdates"
      :exporting="exporting"
      :self-check-failed="selfCheckFailed"
      @close="menuOpen = false"
      @action="onMenuAction"
    />
    <SelfCheckModal v-model:show="showSelfCheck" />

    <!-- 页面导航 -->
    <nav class="nav">
      <button
        v-for="w in NAV"
        :key="w.key"
        class="nav__item"
        :class="{ 'is-on': navOn(w.key) }"
        v-tip="{ title: w.name, body: w.tip }"
        @click="goNav(w.key)"
      >
        {{ w.short }}
        <i v-if="liveWorld === w.key && currentWorld !== w.key" class="nav__live" />
      </button>
    </nav>

    <!-- 中间：功能下拉 + 搜索英雄 -->
    <div ref="midEl" class="mid">
      <CommandBar
        :commands="commands"
        :compact="narrow"
        :allow-summoner="lcs.isConnected && !as.settings.streamerMode"
        @run="runCommand"
      />
    </div>
    <NModal v-model:show="searchShow">
      <div class="h-160 max-h-[90vh] w-200 max-w-[90vw]">
        <SearchPane ref="searchPaneRef" @navigate-to-summoner="onSearchToSummoner" />
      </div>
    </NModal>

    <div class="right">
      <!-- 复活倒计时 -->
      <div v-if="rts.settings.enabled && rts.info.isDead" class="pill pill--warn">
        复活 {{ Math.ceil(rts.info.timeLeft) }} 秒
      </div>

      <!-- 自动接受：开着且正常时不显示；关掉或出问题时出现琥珀色胶囊 -->
      <div
        v-if="!ags.settings.autoAcceptEnabled || autoAcceptBlocked || lastFailed"
        ref="aaEl"
        class="aa"
      >
        <button
          v-tip="autoAcceptTip"
          class="pill pill--amber aa__pill"
          @click="gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)"
        >
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
            <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4" />
            <path d="M8 4.6V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.4" />
          </svg>
          <span class="pill__txt">{{ aaPillText }}</span>
        </button>
        <button
          v-tip="'自动接受诊断\n哪一环没准备好、上次为什么没接上'"
          class="aa__caret"
          :class="{ 'is-open': diagFrom === 'aa' }"
          aria-label="自动接受诊断"
          @click.stop="toggleDiag('aa')"
        >
          <svg viewBox="0 0 10 6" width="10" height="6">
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </button>
      </div>

      <!-- 小窗：云顶时；自动选人：大乱斗时 -->
      <div v-if="currentWorld === 'tft' || liveWorld === 'tft'" class="aa">
        <button
          class="pill aa__pill"
          :class="{ 'is-on': tows.show }"
          v-tip="{
            title: tows.show ? '收起小窗' : '打开小窗',
            body:
              '在游戏上方置顶显示当前阵容和拿牌提醒，只显示、不点击。' +
              (tows.settings.autoShowInTft ? '\n进入云顶对局时会自动打开。' : ''),
            kbd: 'Alt+Shift+T'
          }"
          @click="wm.tftOverlayWindow.toggle()"
        >
          <b class="switch" /><span class="pill__txt">小窗</span
          ><small v-if="tows.settings.autoShowInTft" class="pill__sub">自动</small>
        </button>
        <NPopover trigger="click" placement="bottom-end" :show-arrow="false">
          <template #trigger>
            <button v-tip="'小窗选项'" class="aa__caret" aria-label="小窗选项">
              <svg viewBox="0 0 10 6" width="10" height="6">
                <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </button>
          </template>
          <div class="ov-menu">
            <NCheckbox
              :checked="tows.settings.autoShowInTft"
              @update:checked="(v: boolean) => wm.tftOverlayWindow.setAutoShowInTft(v)"
            >
              进入云顶对局时自动打开
            </NCheckbox>
            <div class="ov-menu__hint">游戏需用无边框模式。不透明度、鼠标穿透在「设置 › 云顶」。</div>
            <button type="button" class="haru-subnav__action" @click="openSettingsModal('tft')">
              小窗设置 ›
            </button>
          </div>
        </NPopover>
      </div>
      <button
        v-else-if="currentWorld === 'aram'"
        class="pill"
        :class="{ 'is-on': !ass.temporarilyDisabled }"
        v-tip="{
          title: '自动选人',
          body: '按「设置 → 大乱斗 → 自动选人」里的配置自动选英雄 / 换替补席；关掉只暂停这一局'
        }"
        @click="autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)"
      >
        <b class="switch" /><span class="pill__txt">自动选人</span>
      </button>

      <!-- 更新下载进度（下载中 / 待重启 / 失败） -->
      <button
        v-if="updatePill"
        class="pill update-pill"
        :class="'is-' + updatePill.kind"
        v-tip="{ title: updatePill.tipTitle, body: updatePill.tipBody }"
        @click="onUpdatePillClick"
      >
        <span v-if="updatePill.kind === 'downloading'" class="update-pill__bar">
          <i :style="{ width: updatePill.progress + '%' }" />
        </span>
        <span class="pill__txt">{{ updatePill.text }}</span>
      </button>

      <!-- 客户端识别：两个灯（英雄联盟 / 云顶），点开自动接受诊断 -->
      <button
        ref="stripEl"
        v-tip="stripTip"
        class="strip"
        :class="{ 'is-open': diagFrom === 'strip' }"
        @click.stop="toggleDiag('strip')"
      >
        <i class="dot" :class="lcuState.light" /><i class="dot" :class="tftState.light" />
        <span class="strip__txt">{{ stripText }}</span>
      </button>

      <HaruLogButton />

      <!-- 检查更新；有新版本时红点，点开更新弹窗 -->
      <button
        v-tip="
          hasNewVersion
            ? { title: `有新版本 ${sus.releaseInfo?.version ?? ''}`, body: '点击查看更新内容并下载' }
            : { title: '检查更新', body: sus.isCheckingUpdates ? '正在检查…' : `当前 ${as.version}` }
        "
        class="ibtn"
        :class="{ 'is-busy': sus.isCheckingUpdates }"
        aria-label="检查更新"
        @click="onUpdateBtn"
      >
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path
            d="M16 10a6 6 0 1 1-1.76-4.24M16 3.5V6.5h-3"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <i v-if="hasNewVersion" class="ibtn__red" />
      </button>

      <!-- 语音档位（安静 / 适中 / 话多） -->
      <NPopover
        v-model:show="voiceOpen"
        trigger="click"
        placement="bottom-end"
        :show-arrow="false"
        raw
      >
        <template #trigger>
          <button
            v-tip="voiceOpen ? null : { title: `语音 · ${voiceLabel}`, body: voiceDesc }"
            class="voice"
            aria-label="语音档位"
          >
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
              <path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor" />
              <path
                v-if="voiceLevel !== 'quiet'"
                d="M13 7.5a3.5 3.5 0 0 1 0 5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <path
                v-if="voiceLevel === 'chatty'"
                d="M15 5a7 7 0 0 1 0 10"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
            <span class="voice__txt"
              ><span class="voice__pre">语音 · </span>{{ voiceLabel }}</span
            >
          </button>
        </template>
        <div class="vseg" role="radiogroup" aria-label="语音档位">
          <button
            v-for="l in VOICE_LEVELS"
            :key="l.value"
            class="vseg__item"
            :class="{ 'is-on': voiceLevel === l.value }"
            role="radio"
            :aria-checked="voiceLevel === l.value"
            :title="l.desc"
            @click="setVoice(l.value)"
          >
            {{ l.label }}
          </button>
        </div>
      </NPopover>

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
    </div>
    <i class="band" aria-hidden="true" />
  </header>
</template>

<script setup lang="ts">
import logo from '@renderer-shared/assets/icon/haru-lotf.webp'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AutoSelectRenderer } from '@renderer-shared/shards/auto-select'
import { useAutoSelectStore } from '@renderer-shared/shards/auto-select/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useRespawnTimerStore } from '@renderer-shared/shards/respawn-timer/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { toast } from '@renderer-shared/components/haru-hints/toast'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { onClickOutside, useElementSize, useEventListener } from '@vueuse/core'
import { REGION_THEMES, pickRegion } from '@shared/haru/hub-regions'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import { hubRegionLast, hubRegionPref, voiceLevel } from '@main-window/composables/haru-prefs'
import { computed, h, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useDownloadPage } from '@main-window/composables/useDownloadPage'
import { useRoute, useRouter } from 'vue-router'

import { useMainWindowAppContext } from '@main-window/context'
import { worldOfGameMode } from '@main-window/views/aram/modes'

import CommonButtons from '../titlebar/CommonButtons.vue'
import TrafficButtons from '../titlebar/TrafficButtons.vue'
import AutoAcceptDiagCard from './AutoAcceptDiagCard.vue'
import HaruMenu, { type HaruMenuAction } from './HaruMenu.vue'
import CommandBar from './CommandBar.vue'
import HaruLogButton from './HaruLogButton.vue'
import { useHaruLogFeed } from '@main-window/composables/useHaruLogFeed'
import { pushLog } from '@main-window/composables/haru-log'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import type { CommandItem } from '@shared/haru/command-bar'
import SelfCheckModal from '../SelfCheckModal.vue'
import { openWhatsNew } from '../help/help-state'
import { useUpdateActions } from '@main-window/composables/useUpdateActions'
import {
  onTftAcceptedSound,
  useConnectChime,
  useVoiceCues
} from '@main-window/composables/useConnectChime'
import { useWeGame } from '@main-window/composables/useWeGame'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import {
  browseOffline,
  showDisconnectedHomeAgain
} from '@main-window/views/home/use-disconnected-home'
import { CLIENT_INSTALLATION_MAIN_NAMESPACE } from '@renderer-shared/shards/client-installation/context'
import { anyLauncherRunning, type LauncherProcs } from '@shared/haru/launcher-procs'
import { SimpleNotificationsRenderer } from '@main-window/shards/simple-notifications'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientUxStore } from '@renderer-shared/shards/league-client-ux/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { HARU_DIAGNOSTICS_NAMESPACE, type SelfCheckReport } from '@shared/shards/haru-diagnostics'
import { NCheckbox, NModal, NPopover, useMessage, useNotification } from 'naive-ui'
import { explainAcceptFailure, hms, lcuLight, tftLight } from './hint-status'
import SearchPane from '../search-pane/SearchPane.vue'
import { PlayerTabsRenderer } from '@main-window/shards/player-tabs'
import { useSgpStore } from '@renderer-shared/shards/sgp/store'
import {
  ME_ROUTE_NAMES,
  type World,
  brandHomeNav,
  emptyLiveWorldNav,
  liveWorldNav,
  rememberWorld
} from './world'

type NavKey = World | 'hub' | 'toolkit' | 'me'
// 1.6.81：导航 = 指挥台 / 大乱斗 / 云顶 / 工具 / 我的（资讯活动在「功能 › 跳转」里）
const NAV: { key: NavKey; name: string; short: string; tip: string }[] = [
  { key: 'hub', name: '指挥台', short: '指挥台', tip: '战绩、当前阶段、播报、好友、本版前五，一屏看完' },
  { key: 'aram', name: '海克斯大乱斗', short: '大乱斗', tip: '英雄出装；选人时看替补席胜率，会自动切过来' },
  { key: 'tft', name: '云顶之弈', short: '云顶', tip: '阵容（含英雄强化）、我的阵容、强化；进入云顶会自动切过来' },
  { key: 'toolkit', name: '客户端工具', short: '工具', tip: '客户端工具箱（在「我的 › 工具」里）' },
  { key: 'me', name: '我的', short: '我的', tip: '战绩、云顶战绩、当前对局' }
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
const navOn = (k: NavKey) => {
  if (k === 'toolkit') return route.name === 'toolkit'
  if (k === 'me') return isMeRoute.value && route.name !== 'toolkit'
  return currentWorld.value === k
}
const goNav = (k: NavKey) => {
  if (k === 'me') {
    browseOffline()
    goMe()
  } else if (k === 'toolkit') {
    browseOffline()
    void router.replace({ name: 'toolkit' })
  } else goWorld(k)
}

// 1.6.81：中间放不下时搜索收成图标（再窄连「功能」两个字也收起）
const midEl = ref<HTMLElement>()
const { width: midW } = useElementSize(midEl)
const narrow = computed(() => midW.value > 0 && midW.value < 250)
const tiny = computed(() => midW.value > 0 && midW.value < 150)

// 1.6.81：顶栏底部细色带跟当前城邦主题色走
const regionTheme = computed(
  () =>
    REGION_THEMES[
      pickRegion({
        manual: hubRegionPref.value,
        championId: lcs.champSelect.currentChampion || 0,
        last: hubRegionLast.value,
        now: Date.now()
      })
    ]
)
const regionAccent = computed(() => regionTheme.value?.palette.accent ?? '#c8aa6e')
const regionAccent2 = computed(() => regionTheme.value?.palette.accent2 ?? '#0ac8b9')

// 1.6.81：语音档位
const voiceOpen = ref(false)
const voiceLabel = computed(
  () => VOICE_LEVELS.find((l) => l.value === voiceLevel.value)?.label ?? '适中'
)
const voiceDesc = computed(
  () => VOICE_LEVELS.find((l) => l.value === voiceLevel.value)?.desc ?? ''
)
const setVoice = (v: (typeof VOICE_LEVELS)[number]['value']) => {
  voiceLevel.value = v
  voiceOpen.value = false
}

/** 当前对局所在的世界（有对局时） */
// 云顶独立客户端连接状态（云顶 18.6 起不在英雄联盟客户端里，自动接受要连它自己的接口）
const ipc = useInstance(AkariIpcRenderer)
// 1.6.39：和未连接默认页共用一份轮询（每 3 秒）
const { status: tftStatus } = useTftClientStatus()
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

const currentWorld = computed<World | 'events' | 'hub' | null>(() => {
  if (route.name === 'hub') return 'hub'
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
const sgps = useSgpStore()
const pt = useInstance(PlayerTabsRenderer)
const { navigateToTabByPuuidAndSgpServerId } = pt.useNavigateToTab()
const searchShow = ref(false)
const searchPaneRef = useTemplateRef<InstanceType<typeof SearchPane>>('searchPaneRef')
watch(searchShow, (show) => (show ? searchPaneRef.value?.reset() : searchPaneRef.value?.cancel()))
const onSearchToSummoner = (puuid: string, sgpServerId: string | null, setCurrent = true) => {
  const sid = sgpServerId || sgps.availability.sgpServerId
  if (setCurrent) {
    searchShow.value = false
    void navigateToTabByPuuidAndSgpServerId(puuid, sid)
  } else {
    pt.createTab(puuid, sid, { setCurrent: false })
  }
}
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

const aaPillText = computed(() =>
  !ags.settings.autoAcceptEnabled
    ? '自动接受已关闭'
    : autoAcceptBlocked.value
      ? '自动接受受阻'
      : '自动接受没接上'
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
const stripText = computed(() =>
  lcuState.value.light === 'ok' || tftState.value.light === 'ok'
    ? '已连接'
    : lcuState.value.light === 'warn' || tftState.value.light === 'warn'
      ? '识别中'
      : '未连接'
)
const stripTip = computed(() => ({
  title: `英雄联盟 · ${LIGHT_TEXT[lcuState.value.light]}　云顶 · ${LIGHT_TEXT[tftState.value.light]}`,
  body: '点击查看自动接受诊断'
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
  if (e.key === 'Escape') {
    diagFrom.value = null
    menuOpen.value = false
  }
})
const openAutomationSettings = () => {
  diagFrom.value = null
  openSettingsModal('auto.accept')
}

// ===== Haru 菜单（左上角图标）=====
const sus = useSelfUpdateStore()
const lcuxs = useLeagueClientUxStore()
const lc = useInstance(LeagueClientRenderer)
const sn = useInstance(SimpleNotificationsRenderer)
const message = useMessage()

// 1.6.66：上次在线更新的结果。以前失败了没有任何提示，看起来像「关了就没了」
const notification = useNotification()
const { url: downloadPageUrl } = useDownloadPage()
watch(
  () => [sus.lastUpdateSucceeded, sus.lastUpdateFailure] as const,
  ([ok, failure]) => {
    if (ok === false && failure) {
      // 1.6.74：附上下载页链接，点一下就能手动下载最新安装包
      notification.warning({
        title: `更新到 ${failure.version} 没装上`,
        content: () =>
          h('div', [
            `原因：${failure.reason}。再点一次更新会改用完整安装包；也可以`,
            h(
              'a',
              { href: downloadPageUrl.value, target: '_blank', style: 'color: var(--la-gold-1)' },
              '点这里下载最新安装包'
            ),
            '手动覆盖。'
          ]),
        duration: 0
      })
    } else if (ok === true) {
      notification.success({ title: `已更新到 ${as.version}`, duration: 5000 })
    }
  },
  { immediate: true }
)
const { checkUpdates } = useUpdateActions()
const menuBtnEl = ref<HTMLElement>()
const menuEl = ref<{ $el: HTMLElement } | null>(null)
const menuOpen = ref(false)
const exporting = ref(false)
const showSelfCheck = ref(false)
const hasNewVersion = computed(() => !!sus.releaseInfo?.isNew)
// 1.6.63：顶栏更新进度
const updatePill = computed(() => {
  const p = sus.updateProgressInfo
  if (!p) return null
  switch (p.phase) {
    case 'downloading': {
      const progress = Math.min(100, Math.max(0, p.downloadingProgress * 100))
      return {
        kind: 'downloading',
        progress,
        text: `更新下载 ${progress.toFixed(0)}%`,
        tipTitle: '正在下载更新',
        tipBody: '点击查看详情或取消'
      }
    }
    case 'waiting-for-restart':
      return {
        kind: 'ready',
        progress: 100,
        text: '重启以更新',
        tipTitle: '更新已下载',
        tipBody: '点击查看；退出 Haru 时会自动安装'
      }
    case 'download-failed':
      return {
        kind: 'failed',
        progress: 0,
        text: '更新下载失败',
        tipTitle: '更新下载失败',
        tipBody: '点击重试'
      }
    default:
      return null
  }
})
const onUpdatePillClick = () => sn.showNewReleaseModal()
const onUpdateBtn = () => {
  if (hasNewVersion.value) sn.showNewReleaseModal()
  else void checkUpdates()
}
const autoAcceptMenu = computed(() => {
  const on = ags.settings.autoAcceptEnabled
  const d = ags.settings.autoAcceptDelaySeconds
  return { on, text: on ? `开 · ${d > 0 ? `延时 ${d} 秒` : '立即接受'}` : '关' }
})
onClickOutside(
  () => menuEl.value?.$el,
  () => (menuOpen.value = false),
  { ignore: [menuBtnEl] }
)
watch(diagFrom, (v) => v && (menuOpen.value = false))
watch(menuOpen, (v) => v && (diagFrom.value = null))

// 启动后静默自检一次，有数据源不可用时在图标和菜单「自检与诊断」上显示红点（原来在「我的」底栏）
const selfCheckFailed = ref(false)
setTimeout(async () => {
  try {
    const r = await ipc.call<SelfCheckReport>(HARU_DIAGNOSTICS_NAMESPACE, 'runSelfCheck')
    selfCheckFailed.value = r.items.some((i) => i.status === 'fail')
  } catch {
    // ignore
  }
}, 20_000)
watch(showSelfCheck, (v) => v && (selfCheckFailed.value = false))

const reconnectClient = () => {
  const list = lcuxs.launchedClients
  const target = list.find((c) => c.pid === lcs.auth?.pid) ?? (list.length === 1 ? list[0] : null)
  if (!target) {
    message.warning(
      list.length
        ? '开着多个客户端：在「我的」底部的连接状态里选一个连接'
        : '没有找到正在运行的英雄联盟客户端'
    )
    return
  }
  lc.connect({ ...target, force: true } as any)
  message.info('正在重新连接英雄联盟客户端…')
}

const onMenuAction = async (a: HaruMenuAction) => {
  if (a !== 'check' && a !== 'export') menuOpen.value = false
  switch (a) {
    case 'home':
      void onBrandClick()
      break
    case 'settings':
      openSettingsModal()
      break
    case 'about':
      openSettingsModal('about')
      break
    case 'check':
      await checkUpdates()
      break
    case 'release':
      sn.showNewReleaseModal()
      break
    case 'whats-new':
      openWhatsNew('all')
      break
    case 'self-check':
      showSelfCheck.value = true
      break
    case 'export':
      exporting.value = true
      try {
        const r = await ipc.call<{ saved: boolean; filePath?: string }>(
          HARU_DIAGNOSTICS_NAMESPACE,
          'exportDiagnostics'
        )
        if (r.saved) message.success(`已导出到 ${r.filePath}`)
      } catch (e: any) {
        message.warning(`导出失败：${e?.message ?? e}`)
      } finally {
        exporting.value = false
        menuOpen.value = false
      }
      break
    case 'reconnect':
      reconnectClient()
      break
  }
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
        title: '已自动接受（云顶）',
        sub: `${hms(st.lastAcceptAt!)}${cost} · 客户端上的确认框可能还显示着，不用再点`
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

// 1.6.37：主进程接受成功立刻推过来（不用等 3 秒一次的状态轮询）；1.6.60：画面点击兜底已移除
ipc.onEventVue(TFT_CLIENT_NAMESPACE, 'tft-accepted', (e: { via?: string; at?: number }) => {
  onTftAcceptedSound()
  toast({
    kind: 'success',
    key: 'tft-accept',
    title: '已自动接受（云顶）',
    sub: `${hms(e?.at ?? Date.now())} · 客户端上的确认框可能还显示着，不用再点`
  })
})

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

const goWorld = (w: World | 'events' | 'hub') => {
  // 1.6.39：主动点世界 = 要看离线内容，收起未连接默认页
  browseOffline()
  if (w === 'aram' || w === 'tft') rememberWorld(w)
  void router.replace({ name: w })
}

// 1.6.38：左上角图标启动 WeGame
const { launch: launchWeGame, launching: wegameLaunching } = useWeGame({
  onNotFound: () => openSettingsModal('general.wegamePath')
})

// 1.6.49：HARU 图标 = 回到「打开游戏，Haru 随时就位」页；WeGame / 英雄联盟 / 云顶都没开时才启动 WeGame
const brandChecking = ref(false)
// 1.6.60：路由决定抽到 world.ts 的 brandHomeNav（带单测）；连着客户端时从资讯 / 云顶 / 我的都回大乱斗默认页
const goLaunchHome = () => {
  const nav = brandHomeNav({
    anyConnected: lcs.isConnected || tftLive.value,
    routeName: route.name as string | undefined,
    hasQuery: Object.keys(route.query).length > 0
  })
  if (nav.showDisconnectedHome) showDisconnectedHomeAgain()
  if (nav.go) {
    rememberWorld('aram')
    void router.replace(nav.go)
  }
}
// 1.6.60：查进程最多等 3 秒，避免主进程卡住时 brandChecking 一直为真、之后点图标全被忽略
const probeLaunchers = () =>
  Promise.race([
    ipc
      .call<LauncherProcs | null>(CLIENT_INSTALLATION_MAIN_NAMESPACE, 'getLauncherProcesses')
      .catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 3000))
  ])
const onBrandClick = async () => {
  // 1.6.60：先回首页再判断忙不忙，WeGame 正在启动时点图标也照样切回首页
  goLaunchHome()
  if (brandChecking.value || wegameLaunching.value) return
  brandChecking.value = true
  try {
    if (lcs.isConnected || tftLive.value) {
      toast({ kind: 'info', key: 'wegame', title: '游戏已经开着', sub: '不再重复启动，已切回首页' })
      return
    }
    const procs = await probeLaunchers()
    if (anyLauncherRunning(procs)) {
      toast({
        kind: 'info',
        key: 'wegame',
        title: procs?.lol || procs?.tft ? '游戏已经开着' : 'WeGame 已经开着',
        sub: '不再重复启动，已切回首页'
      })
      return
    }
    await launchWeGame()
  } finally {
    brandChecking.value = false
  }
}

// 1.6.38：连接成功音效（英雄联盟客户端连上 / 云顶客户端打开，各一次）
useConnectChime({
  lcu: () => lcs.isConnected,
  tft: () => !!tftStatus.value?.clientActive
})
// 1.6.45：语音提示（启动 / 英雄联盟自动接受成功 / 新版本可用），和连接音效同一个队列
useVoiceCues({
  appVersion: () => as.version,
  readyCheckResponse: () => lcs.matchmaking.readyCheck?.playerResponse ?? null,
  autoAcceptEnabled: () => ags.settings.autoAcceptEnabled,
  update: () => sus.releaseInfo
})

// ===== 1.6.63：命令栏 + 播报流 =====
useHaruLogFeed()
const appCommon = useInstance(AppCommonRenderer)
const eas = useExtraAssetsStore()
const championCommands = computed<CommandItem[]>(() => {
  const ids = new Set<number>([
    ...Object.keys(lcs.gameData.champions).map(Number),
    ...Object.keys(eas.heroListMap ?? {}).map(Number)
  ])
  const out: CommandItem[] = []
  for (const id of ids) {
    if (!(id > 0)) continue
    const g = (
      eas.heroListMap as Record<
        number,
        { title?: string; name?: string; alias?: string; keywords?: string }
      >
    )[id]
    const c = lcs.gameData.champions[id]
    const name = g?.title || c?.name
    if (!name) continue
    out.push({
      id: `champ:${id}`,
      group: '英雄',
      title: `${name} · 大乱斗出装`,
      hint: g?.name && g.name !== name ? g.name : undefined,
      keywords: [g?.name, g?.alias, c?.alias, g?.keywords].filter(Boolean).join(',')
    })
  }
  return out
})
const commands = computed<CommandItem[]>(() => [
  {
    id: 'toggle:auto-accept',
    group: '开关',
    title: ags.settings.autoAcceptEnabled ? '关闭自动接受' : '打开自动接受',
    hint: ags.settings.autoAcceptEnabled ? '当前：开' : '当前：关',
    keywords: '自动接受,zdjs,accept'
  },
  {
    id: 'toggle:auto-select',
    group: '开关',
    title: ass.temporarilyDisabled ? '恢复自动选人' : '暂停自动选人（本局）',
    hint: ass.temporarilyDisabled ? '当前：暂停' : '当前：开',
    keywords: '自动选人,zdxr,select'
  },
  {
    id: 'toggle:streamer',
    group: '开关',
    title: as.settings.streamerMode ? '关闭主播模式' : '打开主播模式',
    hint: as.settings.streamerMode ? '当前：开' : '当前：关',
    keywords: '主播,隐私,zbms,streamer'
  },
  { id: 'act:check-update', group: '操作', title: '检查更新', keywords: 'jcgx,update,升级' },
  { id: 'act:reconnect', group: '操作', title: '重新连接客户端', keywords: 'cxlj,reconnect,连接' },
  { id: 'act:self-check', group: '操作', title: '自检与诊断', keywords: 'zj,诊断,check' },
  { id: 'act:settings', group: '操作', title: '打开设置', keywords: 'sz,settings,设置' },
  { id: 'go:hub', group: '跳转', title: '指挥台', keywords: 'zht,hub,首页,home' },
  { id: 'go:events', group: '跳转', title: '资讯活动', keywords: 'zx,hd,events,资讯' },
  { id: 'go:aram', group: '跳转', title: '大乱斗', keywords: 'dld,aram,出装' },
  { id: 'go:tft', group: '跳转', title: '云顶之弈', keywords: 'yd,tft,阵容' },
  { id: 'go:player-tabs', group: '跳转', title: '我的战绩', keywords: 'zj,wdzj,history,战绩' },
  { id: 'go:tft-history', group: '跳转', title: '云顶战绩', keywords: 'ydzj,tft' },
  { id: 'go:ongoing-game', group: '跳转', title: '当前对局', keywords: 'dqdj,ongoing,对局' },
  { id: 'go:toolkit', group: '跳转', title: '客户端工具', keywords: 'gj,toolkit,工具' },
  ...championCommands.value
])
const runCommand = async (id: string, q: string) => {
  if (id === 'summoner') {
    searchShow.value = true
    setTimeout(() => searchPaneRef.value?.searchFor(q), 0)
    return
  }
  if (id.startsWith('champ:')) {
    const championId = Number(id.slice(6))
    rememberWorld('aram')
    void router.replace({ name: 'aram', query: { champion: String(championId) } })
    return
  }
  if (id.startsWith('go:')) {
    const name = id.slice(3)
    if (name === 'aram' || name === 'tft' || name === 'events' || name === 'hub') goWorld(name)
    else void router.replace({ name })
    return
  }
  switch (id) {
    case 'toggle:auto-accept':
      await gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)
      pushLog('AUTO', ags.settings.autoAcceptEnabled ? '自动接受已打开' : '自动接受已关闭', 'info')
      break
    case 'toggle:auto-select':
      await autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)
      break
    case 'toggle:streamer':
      await appCommon.setStreamerMode(!as.settings.streamerMode)
      break
    case 'act:check-update':
      await checkUpdates()
      break
    case 'act:reconnect':
      reconnectClient()
      break
    case 'act:self-check':
      showSelfCheck.value = true
      break
    case 'act:settings':
      openSettingsModal()
      break
  }
}

const goMe = () => {
  if (!isMeRoute.value) void router.replace({ name: 'player-tabs' })
}
</script>

<style scoped>
/* 1.6.81 顶栏（B8）：56px 高，深海军蓝底 + 1px 金线；底部 2px 城邦色带；不用毛玻璃 */
.topbar {
  position: relative;
  z-index: 100;
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  padding-left: 14px;
  background: linear-gradient(180deg, #0d1424 0%, #0a0f1b 100%);
  border-bottom: 1px solid rgba(200, 170, 110, 0.22);
  -webkit-app-region: drag;
}
.topbar.is-mac {
  padding-left: calc(14px + var(--la-mac-titlebar-safe-left, 70px));
}
.band {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--band, #c8aa6e) 18%,
    var(--band2, #0ac8b9) 60%,
    var(--band, #c8aa6e) 86%,
    transparent 100%
  );
  opacity: 0.75;
}
.topbar button,
.topbar :deep(.common-buttons),
.traffic {
  -webkit-app-region: no-drag;
}

/* ---- 品牌：金六边形图标 + 双行 Haru / LOTF ---- */
.brand {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 14px 0 4px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.brand::after {
  content: '';
  position: absolute;
  right: 0;
  top: 50%;
  width: 1px;
  height: 26px;
  transform: translateY(-50%);
  background: linear-gradient(180deg, transparent, rgba(200, 170, 110, 0.5), transparent);
}
.brand:hover,
.brand.is-open {
  background: rgba(200, 170, 110, 0.08);
  border-color: rgba(200, 170, 110, 0.4);
}
.brand img {
  width: 32px;
  height: 32px;
}
.brand__w {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1;
}
.brand__w b {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #ecd8a8;
}
.brand__w s {
  margin-top: 3px;
  text-decoration: none;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 4.6px;
  color: #a5a08f;
}
.brand__dot {
  position: absolute;
  left: 30px;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ecd8a8;
  box-shadow: 0 0 0 1.5px #0b111d;
}
.brand__dot.is-red {
  background: var(--hx-red);
}

/* ---- 页面导航 ---- */
.nav {
  flex-shrink: 0;
  display: flex;
  align-self: stretch;
  gap: 2px;
}
.nav__item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 12px;
  border: 0;
  background: transparent;
  color: var(--la-text-2);
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
.nav__item:hover {
  color: #e8d3a2;
}
.nav__item:focus-visible {
  outline: 1px solid rgba(200, 170, 110, 0.6);
  outline-offset: -6px;
}
.nav__item.is-on {
  color: #ecd8a8;
}
.nav__item.is-on::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 0;
  height: 2px;
  background: var(--hx-gold);
}
.nav__live {
  position: absolute;
  top: 14px;
  right: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--la-teal);
}

/* ---- 中间：功能 + 搜索（空白处仍可拖动窗口） ---- */
.mid {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ---- 右侧 ---- */
.right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: 8px;
}
.right > .traffic,
.right > :deep(.common-buttons) {
  flex-shrink: 0;
}
.pill {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: 14px;
  border: 1px solid rgba(200, 170, 110, 0.24);
  background: rgba(255, 255, 255, 0.025);
  color: var(--la-dim);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.pill__txt {
  white-space: nowrap;
}
.pill--amber {
  color: #f2b45a;
  border-color: rgba(242, 160, 60, 0.55);
  background: rgba(242, 160, 60, 0.08);
}
.pill--warn {
  cursor: default;
  color: var(--la-red);
  border-color: rgba(229, 72, 77, 0.45);
}
.pill__sub {
  font-size: 11px;
  color: var(--la-teal);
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
  border: 1px solid rgba(200, 170, 110, 0.24);
  border-top-right-radius: 14px;
  border-bottom-right-radius: 14px;
  background: rgba(255, 255, 255, 0.025);
  color: var(--la-dim);
  cursor: pointer;
}
.pill--amber + .aa__caret {
  color: #f2b45a;
  border-color: rgba(242, 160, 60, 0.55);
  background: rgba(242, 160, 60, 0.08);
}
.aa__caret svg {
  transition: transform 0.15s;
}
.aa__caret:hover,
.aa__caret.is-open {
  color: #ecd8a8;
}
.aa__caret.is-open svg {
  transform: rotate(180deg);
}
.switch {
  position: relative;
  flex-shrink: 0;
  width: 24px;
  height: 14px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.12);
  transition: background 0.2s;
}
.switch::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  transition:
    left 0.2s var(--la-ease-out),
    background 0.2s;
}
.pill.is-on {
  color: var(--la-color-text-primary);
  border-color: rgba(10, 200, 185, 0.4);
}
.pill.is-on .switch {
  background: rgba(10, 200, 185, 0.4);
}
.pill.is-on .switch::after {
  left: 12px;
  background: var(--la-teal);
}
.update-pill {
  color: var(--la-teal);
  font-variant-numeric: tabular-nums;
}
.update-pill.is-failed {
  color: #f08a8d;
}
.update-pill__bar {
  position: relative;
  flex-shrink: 0;
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.update-pill__bar i {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--la-teal);
  transition: width 0.3s;
}
.ov-menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  max-width: 240px;
}
.ov-menu__hint {
  font-size: 12px;
  color: var(--la-text-3);
}

/* 客户端识别灯 */
.strip {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: var(--la-text-2);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.strip:hover,
.strip.is-open {
  border-color: rgba(200, 170, 110, 0.3);
}
.strip__txt {
  margin-left: 3px;
}
.dot {
  display: inline-block;
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4a5160;
}
.dot.ok {
  background: var(--hx-teal);
}
.dot.warn {
  background: var(--la-warn);
}
.dot.bad {
  background: var(--hx-red);
}

/* 图标按钮：检查更新 */
.ibtn {
  position: relative;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: #c9c2ad;
  cursor: pointer;
}
.ibtn:hover {
  color: #ecd8a8;
  border-color: rgba(200, 170, 110, 0.3);
}
.ibtn.is-busy svg {
  animation: tb-spin 1s linear infinite;
}
@keyframes tb-spin {
  to {
    transform: rotate(360deg);
  }
}
.ibtn__red {
  position: absolute;
  right: 4px;
  top: 4px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--hx-red);
  box-shadow: 0 0 0 1.5px #0b111d;
}

/* 语音档位 */
.voice {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid rgba(200, 170, 110, 0.24);
  border-radius: 3px;
  background: rgba(5, 10, 20, 0.5);
  color: #e8d3a2;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.voice:hover {
  border-color: rgba(200, 170, 110, 0.55);
}
.vseg {
  display: flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid rgba(200, 170, 110, 0.45);
  border-radius: 4px;
  background: var(--hx-dots), #0c1322;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
}
.vseg__item {
  min-width: 56px;
  height: 28px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: var(--la-text-2);
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
}
.vseg__item:hover {
  color: #ecd8a8;
}
.vseg__item.is-on {
  color: #ecd8a8;
  border-color: var(--hx-gold);
  background: rgba(200, 170, 110, 0.12);
}

/* ---- 窄窗口：不换行、不挤出窗口按钮（按宽度依次收起次要文字） ---- */
@media (max-width: 1366px) {
  .strip__txt,
  .pill__sub,
  .voice__pre {
    display: none;
  }
}
@media (max-width: 1280px) {
  .topbar {
    gap: 12px;
  }
  .nav__item {
    padding: 0 10px;
    font-size: 14px;
  }
}
@media (max-width: 1024px) {
  .aa__pill.pill--amber .pill__txt,
  .voice__txt {
    display: none;
  }
  .right {
    gap: 6px;
  }
}
@media (max-width: 960px) {
  .topbar {
    gap: 8px;
    padding-left: 8px;
  }
  .brand {
    padding-right: 10px;
    gap: 6px;
  }
  .brand img {
    width: 28px;
    height: 28px;
  }
  .brand__w b {
    font-size: 16px;
  }
  .brand__w s {
    letter-spacing: 3.6px;
  }
  .nav__item {
    padding: 0 7px;
    font-size: 13px;
  }
  .nav__item.is-on::after {
    left: 6px;
    right: 6px;
  }
  .pill {
    padding: 0 8px;
  }
  .voice {
    padding: 0 7px;
  }
}
@media (max-width: 880px) {
  .right .pill:not(.update-pill) .pill__txt {
    display: none;
  }
  .right {
    gap: 4px;
  }
  .nav__item {
    padding: 0 6px;
  }
  .ibtn {
    width: 28px;
  }
  .right > .traffic :deep(.traffic-button) {
    width: 40px;
  }
}
@media (max-width: 760px) {
  .brand__w {
    display: none;
  }
}
.topbar.is-tiny .mid :deep(.cmdbar__menu-btn span),
.topbar.is-tiny .mid :deep(.cmdbar__menu-btn > svg:last-child) {
  display: none;
}
.topbar.is-tiny .mid :deep(.cmdbar__menu-btn) {
  padding: 0 8px;
}
.topbar.is-tiny .mid :deep(.cmdbar) {
  gap: 6px;
}
</style>
