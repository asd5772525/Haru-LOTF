<template>
  <header ref="barEl" class="topbar" :class="{ 'is-mac': as.isMacOS }">
    <!-- 1.6.38：左上角 Haru 图标 = 启动 WeGame；原来的 Haru 菜单（设置、更新、自检…）移到右边「我的」旁的 ▾ -->
    <button
      v-tip="{ title: '回到「打开游戏」页', body: 'WeGame / 英雄联盟 / 云顶没开时顺便启动 WeGame；已经开着就只切回首页。找不到 WeGame 时可在「设置 › 通用 › WeGame 路径」手动选择' }"
      class="brand"
      :class="{ 'is-busy': wegameLaunching }"
      aria-label="回到首页 / 启动 WeGame"
      @click="onBrandClick"
    >
      <img :src="logo" alt="" />
      <span class="brand__w"><b>HARU</b><s>LOTF</s></span>
    </button>
    <SelfCheckModal v-model:show="showSelfCheck" />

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
        <span class="worlds__long">{{ w.name }}</span><span class="worlds__short">{{ w.short }}</span>
        <i v-if="liveWorld === w.key && currentWorld !== w.key" class="worlds__live" />
      </button>
    </nav>

    <!-- 识别条：每个客户端一个灯，文字写当前阶段；点击打开诊断卡 -->
    <button ref="stripEl" class="strip" @click.stop="toggleDiag('strip')">
      <span v-tip="lcuTip" class="strip__item"
        ><i class="dot" :class="lcuState.light" /><span class="strip__long">英雄联盟</span
        ><span class="strip__short">LOL</span><span class="strip__state">&nbsp;{{ lcuState.text }}</span></span
      >
      <span class="strip__sep" />
      <span v-tip="tftTip" class="strip__item"
        ><i class="dot" :class="tftState.light" />云顶<span class="strip__state">&nbsp;{{ tftState.text }}</span></span
      >
    </button>

    <!-- 1.6.60：顶栏中间原来是一大块空白。放「现在在干嘛」（队列 · 阶段 · 排队时间 / 已选英雄）和召唤师搜索入口；窄窗口隐藏 -->
    <div class="mid">
      <component
        :is="nowClickable ? 'button' : 'span'"
        v-if="now"
        v-tip="nowClickable ? { title: '当前对局', body: '点击查看双方战绩、预组队' } : null"
        class="now"
        :class="[`is-${now.tone}`, { 'is-link': nowClickable }]"
        @click="nowClickable && router.replace({ name: 'ongoing-game' })"
      >
        <i class="now__dot" /><span class="now__text">{{ now.text }}</span
        ><small v-if="now.sub" class="now__sub">{{ now.sub }}</small>
      </component>
      <!-- 1.6.63：命令栏常驻（替代原来的「搜索召唤师」按钮；查战绩输入「名字#编号」） -->
      <CommandBar
        :commands="commands"
        :hotkey="commandBarHotkey"
        :allow-summoner="lcs.isConnected && !as.settings.streamerMode"
        @run="runCommand"
      />
    </div>
    <NModal v-model:show="searchShow">
      <div class="h-160 max-h-[90vh] w-200 max-w-[90vw]">
        <SearchPane ref="searchPaneRef" @navigate-to-summoner="onSearchToSummoner" />
      </div>
    </NModal>

    <!-- 复活倒计时 -->
    <div v-if="rts.settings.enabled && rts.info.isDead" class="pill pill--warn">
      复活 {{ Math.ceil(rts.info.timeLeft) }} 秒
    </div>

    <!-- 常用开关（1.6.58：自动接受开着且正常时不显示，避免和左侧重复；关掉或出问题时才出现提醒） -->
    <div v-if="!ags.settings.autoAcceptEnabled || autoAcceptBlocked || lastFailed" ref="aaEl" class="aa">
      <button
        v-tip="autoAcceptTip"
        class="pill aa__pill"
        :class="{ 'is-on': ags.settings.autoAcceptEnabled, 'pill--warn': autoAcceptBlocked }"
        @click="gameflow.setAutoAcceptEnabled(!ags.settings.autoAcceptEnabled)"
      >
        <b class="switch" /><span><span class="pill__pre">自动</span>接受</span>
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
    <!-- 小窗（1.6.36 合成一个拆分按钮）：主按钮开 / 收小窗，▾ 里勾选「进入云顶对局时自动打开」 -->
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
        <b class="switch" />小窗<small v-if="tows.settings.autoShowInTft" class="pill__sub">自动</small>
      </button>
      <NPopover trigger="click" placement="bottom-end" :show-arrow="false">
        <template #trigger>
          <button v-tip="'小窗选项'" class="aa__caret">
            <svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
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
          <button type="button" class="haru-subnav__action" @click="openSettingsModal('tft')">小窗设置 ›</button>
        </div>
      </NPopover>
    </div>
    <button
      v-else-if="currentWorld === 'aram'"
      class="pill"
      :class="{ 'is-on': !ass.temporarilyDisabled }"
      v-tip="{ title: '自动选人', body: '按「设置 → 大乱斗 → 自动选人」里的配置自动选英雄 / 换替补席；关掉只暂停这一局' }"
      @click="autoSelect.setTemporarilyDisabled(!ass.temporarilyDisabled)"
    >
      <b class="switch" />自动选人
    </button>

    <!-- 1.6.63：更新进度常驻顶栏（之前只在「我的」页头，开始下载后弹窗一关就看不到进度） -->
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
      {{ updatePill.text }}
    </button>

    <HaruLogButton />

    <!-- 我的：主按钮进「我的」页；▾ 是 Haru 菜单（设置 Ctrl+,、检查更新、自检与诊断、重新连接…，1.6.38 从左上角图标移过来） -->
    <div class="me-wrap">
    <button
      v-tip="{ title: '我的', body: '战绩、对局、客户端工具；▾ 里是设置、更新和自检' }"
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
    <button
      ref="menuBtnEl"
      v-tip="menuOpen ? null : { title: 'Haru 菜单', body: '设置（Ctrl+,）、检查更新、自检与诊断、重新连接客户端' }"
      class="me__caret"
      :class="{ 'is-open': menuOpen }"
      aria-haspopup="menu"
      :aria-expanded="menuOpen"
      aria-label="Haru 菜单"
      @click.stop="menuOpen = !menuOpen"
    >
      <i v-if="hasNewVersion || selfCheckFailed" class="me__badge" :class="{ 'is-red': !hasNewVersion }" aria-hidden="true" />
      <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
    </button>
    <HaruMenu
      v-if="menuOpen"
      ref="menuEl"
      anchor="right"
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
    </div>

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
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { toast } from '@renderer-shared/components/haru-hints/toast'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { onClickOutside, useEventListener } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useMainWindowAppContext } from '@main-window/context'
import { worldOfGameMode } from '@main-window/views/aram/modes'

import CommonButtons from '../titlebar/CommonButtons.vue'
import TrafficButtons from '../titlebar/TrafficButtons.vue'
import AutoAcceptDiagCard from './AutoAcceptDiagCard.vue'
import HaruMenu, { type HaruMenuAction } from './HaruMenu.vue'
import CommandBar from './CommandBar.vue'
import HaruLogButton from './HaruLogButton.vue'
import { commandBarHotkey } from '@main-window/composables/haru-prefs'
import { useHaruLogFeed } from '@main-window/composables/useHaruLogFeed'
import { pushLog } from '@main-window/composables/haru-log'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import type { CommandItem } from '@shared/haru/command-bar'
import SelfCheckModal from '../SelfCheckModal.vue'
import { openWhatsNew } from '../help/help-state'
import { useUpdateActions } from '@main-window/composables/useUpdateActions'
import { onTftAcceptedSound, useConnectChime, useVoiceCues } from '@main-window/composables/useConnectChime'
import { useWeGame } from '@main-window/composables/useWeGame'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { browseOffline, showDisconnectedHomeAgain } from '@main-window/views/home/use-disconnected-home'
import { CLIENT_INSTALLATION_MAIN_NAMESPACE } from '@renderer-shared/shards/client-installation/context'
import { anyLauncherRunning, type LauncherProcs } from '@shared/haru/launcher-procs'
import { SimpleNotificationsRenderer } from '@main-window/shards/simple-notifications'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientUxStore } from '@renderer-shared/shards/league-client-ux/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { HARU_DIAGNOSTICS_NAMESPACE, type SelfCheckReport } from '@shared/shards/haru-diagnostics'
import { NCheckbox, NModal, NPopover, useMessage } from 'naive-ui'
import { explainAcceptFailure, hms, lcuLight, nowStatus, tftLight } from './hint-status'
import SearchPane from '../search-pane/SearchPane.vue'
import { PlayerTabsRenderer } from '@main-window/shards/player-tabs'
import { useSgpStore } from '@renderer-shared/shards/sgp/store'
import { ME_ROUTE_NAMES, type World, brandHomeNav, emptyLiveWorldNav, liveWorldNav, rememberWorld } from './world'

const WORLDS: { key: World | 'events'; name: string; short: string; tip: string }[] = [
  { key: 'aram', name: '海克斯大乱斗', short: '大乱斗', tip: '英雄出装；选人时看替补席胜率，会自动切过来' },
  { key: 'tft', name: '云顶之弈', short: '云顶', tip: '阵容（含英雄强化）、我的阵容、强化；进入云顶会自动切过来' },
  { key: 'events', name: '资讯活动', short: '资讯', tip: '热点活动（白嫖标注）、客户端领取、版本资讯（大乱斗 / 云顶分开看）' }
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
// 1.6.60：顶栏中间状态 + 召唤师搜索（搜索面板和「我的 › 战绩」标题栏里的是同一个）
const now = computed(() =>
  nowStatus({
    lcuConnected: lcs.isConnected,
    phase: lcs.gameflow.phase,
    queueName:
      lcs.gameflow.session?.gameData?.queue?.description || lcs.gameflow.session?.gameData?.queue?.name || null,
    champName: lcs.champSelect.currentChampion
      ? (lcs.gameData.champions[lcs.champSelect.currentChampion]?.name ?? null)
      : null,
    timeInQueue: lcs.matchmaking.search?.timeInQueue ?? null,
    estimatedQueueTime: lcs.matchmaking.search?.estimatedQueueTime ?? null,
    tftActive: tftLive.value,
    tftLobbyState: tftStatus.value?.lobbyState ?? null
  })
)
const nowClickable = computed(
  () =>
    lcs.isConnected &&
    ['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'].includes(lcs.gameflow.phase ?? '') &&
    route.name !== 'ongoing-game'
)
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
const autoAcceptMenu = computed(() => {
  const on = ags.settings.autoAcceptEnabled
  const d = ags.settings.autoAcceptDelaySeconds
  return { on, text: on ? `开 · ${d > 0 ? `延时 ${d} 秒` : '立即接受'}` : '关' }
})
onClickOutside(() => menuEl.value?.$el, () => (menuOpen.value = false), { ignore: [menuBtnEl] })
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
      list.length ? '开着多个客户端：在「我的」底部的连接状态里选一个连接' : '没有找到正在运行的英雄联盟客户端'
    )
    return
  }
  lc.connect({ ...target, force: true } as any)
  message.info('正在重新连接英雄联盟客户端…')
}

const onMenuAction = async (a: HaruMenuAction) => {
  if (a !== 'check' && a !== 'export') menuOpen.value = false
  switch (a) {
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

const goWorld = (w: World | 'events') => {
  // 1.6.39：主动点世界 = 要看离线内容，收起未连接默认页
  browseOffline()
  if (w !== 'events') rememberWorld(w)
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
    const g = (eas.heroListMap as Record<number, { title?: string; name?: string; alias?: string; keywords?: string }>)[id]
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
  { id: 'act:hotkey', group: '操作', title: '命令栏快捷键', hint: commandBarHotkey.value || '未设置', keywords: 'kjj,hotkey,快捷键' },
  { id: 'go:events', group: '跳转', title: '资讯首页', keywords: 'zx,sy,home,events,首页' },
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
    if (name === 'aram' || name === 'tft' || name === 'events') goWorld(name)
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
    case 'act:hotkey':
      openSettingsModal('win.commandBarHotkey')
      break
  }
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
/* 悬停 / 打开时金色描边 + 小箭头，提示「这里是 Haru 菜单」 */
.brand {
  border: 1px solid transparent;
}
.brand:hover,
.brand.is-open {
  border-color: rgba(212, 175, 55, 0.5);
}
.brand__chev {
  color: var(--la-gold-1);
  opacity: 0.55;
  transition:
    transform 0.15s,
    opacity 0.15s;
}
.brand:hover .brand__chev,
.brand.is-open .brand__chev {
  opacity: 1;
}
.brand.is-open .brand__chev {
  transform: rotate(180deg);
}
/* 有新版本：图标右上角小金点（自检失败时为红点） */
.brand__dot {
  position: absolute;
  left: 26px;
  top: 2px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f3d98b;
  box-shadow: 0 0 6px rgba(243, 217, 139, 0.8);
}
.brand__dot.is-red {
  background: #f05252;
  box-shadow: 0 0 6px rgba(240, 82, 82, 0.7);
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

/* 一级（世界，1.6.36）：14px 600，选中 = 浅金底胶囊 + 金下划线，和二级页签（只有下划线）区分开 */
.worlds__item {
  position: relative;
  display: flex;
  align-items: center;
  align-self: center;
  height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--la-text-2);
  font-weight: 600;
  font-size: 14px;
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
  outline: 2px solid rgba(212, 175, 55, 0.6);
  outline-offset: 1px;
  color: #f1dc9a;
}

.worlds__item.is-on {
  color: #f1dc9a;
  background: var(--la-gold-soft);
  box-shadow: inset 0 0 0 1px rgba(212, 175, 55, 0.4);
}
.worlds__item.is-on::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: -11px;
  height: 2px;
  border-radius: 1px;
  background: var(--la-gold-2);
}

.worlds__live {
  position: absolute;
  top: 5px;
  right: 4px;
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
  background: var(--la-ok);
  box-shadow: 0 0 6px var(--la-ok);
}
.dot.warn {
  background: var(--la-warn);
  box-shadow: 0 0 6px var(--la-warn);
}
.dot.off {
  background: #666;
}
.dot.bad {
  background: var(--la-bad);
  box-shadow: 0 0 6px var(--la-bad);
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

.update-pill {
  color: var(--la-teal);
  font-variant-numeric: tabular-nums;
}
.update-pill.is-failed {
  color: #e88080;
}
.update-pill__bar {
  position: relative;
  width: 44px;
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

.pill__sub {
  font-size: 12px;
  color: var(--la-teal);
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

.me-wrap {
  position: relative;
  display: flex;
  align-items: center;
  gap: 2px;
}
.me__caret {
  position: relative;
  display: grid;
  place-items: center;
  width: 22px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--la-gold-1, #d6b25e);
  cursor: pointer;
  -webkit-app-region: no-drag;
}
.me__caret:hover,
.me__caret.is-open {
  border-color: rgba(212, 175, 55, 0.5);
  background: rgba(214, 178, 94, 0.12);
}
.me__caret.is-open svg {
  transform: rotate(180deg);
}
.me__badge {
  position: absolute;
  top: 5px;
  right: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d4af37;
  box-shadow: 0 0 6px rgba(212, 175, 55, 0.8);
}
.me__badge.is-red {
  background: #f05252;
  box-shadow: 0 0 6px rgba(240, 82, 82, 0.7);
}
.brand.is-busy {
  opacity: 0.6;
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
  font-size: 12px;
}

.me__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--la-ok);
  box-shadow: 0 0 6px var(--la-ok);
}

.me__dot.is-off {
  background: #666;
  box-shadow: none;
}

.strip__short,
.worlds__short {
  display: none;
}
.me__text,
.me__text small {
  white-space: nowrap;
}
/* 1.6.54：顶栏精简——世界标签用短名，识别条只留灯 + 简称（状态看灯色 / 悬浮），「我的」去掉副标题 */
.worlds__long,
.strip__long,
.strip__state,
.me__text small {
  display: none;
}
.worlds__short,
.strip__short {
  display: inline;
}

/* 窄窗口：先收「我的」的文字，再缩短识别条和世界标签的间距，保证不换行、不挤成点 */
/* 1.6.49：右侧窗口按钮永远不被挤出屏幕；放不下时中间的识别条先收 */
.topbar > .traffic,
.topbar > :deep(.common-buttons) {
  flex-shrink: 0;
}
.topbar > .strip {
  min-width: 0;
  overflow: hidden;
}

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
    padding: 0 9px;
  }
  .worlds__item.is-on::after {
    left: 9px;
    right: 9px;
  }
  .brand span {
    display: none;
  }
  .topbar {
    gap: 8px;
  }
}

/* 1.6.47：最小宽度 840 时顶栏会顶出关闭按钮。识别条只留灯（状态看灯色 / 悬浮提示），收紧间距 */
@media (max-width: 960px) {
  .brand span,
  .me__text small,
  .strip__state,
  .worlds__long,
  .pill__pre,
  .pill__sub {
    display: none;
  }
  .topbar {
    gap: 6px;
  }
  .worlds__short {
    display: inline;
  }
  .pill {
    gap: 5px;
    padding: 5px 8px;
  }
  .strip {
    padding: 5px 8px;
  }
  .worlds__item {
    padding: 0 7px;
  }
  .worlds__item.is-on::after {
    left: 7px;
    right: 7px;
  }
}

/* 1.6.56 方案 A：图标加大 + 双行字标 + 右侧金色分隔线，和导航分开 */
.brand {
  gap: 9px;
  padding: 2px 14px 2px 4px;
  margin-right: 4px;
  border-radius: 8px;
}
.brand::after {
  content: '';
  position: absolute;
  right: 0;
  top: 50%;
  width: 1px;
  height: 22px;
  transform: translateY(-50%);
  background: linear-gradient(180deg, transparent, rgba(212, 175, 55, 0.45), transparent);
}
.brand img {
  width: 28px !important;
  height: 28px !important;
  filter: drop-shadow(0 0 6px rgba(212, 175, 55, 0.35));
}
.brand__w {
  display: flex;
  flex-direction: column;
  line-height: 1;
  text-align: left;
}
.brand__w b {
  font-size: 15px;
  font-weight: 900;
  letter-spacing: 4px;
  background: linear-gradient(180deg, #fff1c4, #d4af37);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.brand__w s {
  text-decoration: none;
  margin-top: 3px;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 3px;
  color: #8c8778;
}

/* 1.6.60：顶栏中间（状态 + 搜索）。占掉原 spacer 的位置，空白处仍可拖动窗口 */
.mid {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  overflow: hidden;
}
.now {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  max-width: 360px;
  height: 28px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: transparent;
  color: var(--la-dim);
  font-size: 12px;
  white-space: nowrap;
}
.now.is-live {
  border-color: rgba(212, 175, 55, 0.28);
  background: rgba(212, 175, 55, 0.06);
  color: #e9d39a;
}
.now.is-link {
  cursor: pointer;
}
.now.is-link:hover {
  border-color: rgba(212, 175, 55, 0.55);
  color: #f4dc8c;
}
.now__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #666;
}
.now.is-live .now__dot {
  background: var(--la-gold-2);
  box-shadow: 0 0 6px var(--la-gold-2);
}
.now.is-idle .now__dot {
  background: var(--la-ok);
}
.now__text {
  overflow: hidden;
  text-overflow: ellipsis;
}
.now__sub {
  flex-shrink: 0;
  color: var(--la-dim);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.find {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 1;
  min-width: 0;
  width: 200px;
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--la-line);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-dim);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s;
}
.find:hover {
  border-color: rgba(212, 175, 55, 0.5);
  color: #e9d39a;
}
.find__text {
  white-space: nowrap;
  overflow: hidden;
}
@media (max-width: 1320px) {
  .find {
    width: auto;
  }
  .now__sub {
    display: none;
  }
}
@media (max-width: 1180px) {
  .now,
  .find__text {
    display: none;
  }
}
@media (max-width: 960px) {
  .find {
    display: none;
  }
}
</style>
