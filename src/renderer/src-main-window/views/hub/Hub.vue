<template>
  <!-- 1.6.69：指挥台「城邦」主题。整页是一个城邦场景（跟随当前英雄出身，可手动固定），
       设计稿舞台 1280×760 等比缩放；每个城邦有自己的布局、物件、叫法、专属模块和战记。 -->
  <div ref="wrap" class="rg-wrap" :class="[`m-${theme.material}`, `r-${theme.key}`]" :style="vars">
    <div class="stage" :style="stageStyle">
      <!-- ===== 场景 ===== -->
      <HubScene
        :theme-key="theme.key"
        :particle="theme.particle"
        :decor="sceneDecor"
        :atmos="sceneAtmos"
      />

      <!-- ===== 顶部：身份 / 城邦 / 开关 ===== -->
      <HubTopBar :theme="theme" :crest="regionEmblem(regionKey)" :now="nowTs" />

      <!-- ===== 英雄旗 ===== -->
      <section
        v-if="lay.banner"
        class="slot banner"
        :class="lay.banner.w > lay.banner.h ? 'is-h' : 'is-v'"
        :style="box(lay.banner)"
      >
        <div
          class="banner__cloth"
          :style="{ '--flag': `url(${asset(roleAsset(theme, 'banner'))})` }"
        >
          <ChampionIcon
            v-if="skinChamp || prestigeCards[0]"
            class="banner__icon"
            :champion-id="skinChamp || prestigeCards[0]?.heroId || 0"
          />
          <div class="banner__txt">
            <b>{{ skinChamp ? champName(skinChamp) : theme.name }}</b>
            <small>{{
              shownSkin && !shownSkin.isBase ? skinLabel(shownSkin.name) : theme.words.banner
            }}</small>
          </div>
        </div>
      </section>

      <!-- ===== 战绩 ===== -->
      <HubRecordCard
        v-if="lay.record"
        class="slot record panel"
        :class="lay.record.w > lay.record.h ? 'is-h' : 'is-v'"
        :style="box(lay.record)"
        :record="record"
        :loading="recordLoading"
      />

      <!-- ===== 皮肤展示位（每个城邦只有这一处） ===== -->
      <HubSkinShowcase
        v-if="lay.skins"
        class="slot skins"
        :class="lay.skins.w >= lay.skins.h ? 'is-h' : 'is-v'"
        :style="box(lay.skins)"
        :horizontal="lay.skins.w >= lay.skins.h"
        :shown-skin="shownSkin"
        :equipped-skin="equippedSkin"
        :my-skins="mySkins"
        :prestige-cards="prestigeCards"
        :skin-label="skinLabel"
        @pick="(id) => (pickedSkin = id)"
      />

      <!-- ===== 城邦专属模块 ===== -->
      <HubRegionModule
        v-if="lay.module"
        class="slot module panel"
        :class="lay.module.w > lay.module.h * 1.6 ? 'is-h' : 'is-v'"
        :style="box(lay.module)"
        :mod="mod"
      />

      <!-- ===== 模式令牌 ===== -->
      <HubModeTokens
        v-if="lay.modes"
        class="slot modes"
        :class="`is-${theme.modes}`"
        :style="box(lay.modes)"
        :modes="modes"
        :current-key="currentMode?.key"
        :layout="theme.modes"
        :disabled="(phase !== 'None' && phase !== 'Lobby') || busy"
        :in-lobby="phase === 'Lobby'"
        @select="(i) => selectMode(modes[i])"
      />

      <!-- ===== 匹配之门 ===== -->
      <HubGate
        v-if="lay.gate"
        class="slot gate"
        :class="`is-${status.tone}`"
        :style="box(lay.gate)"
        :arch="asset(roleAsset(theme, 'gate'))"
        :progress="gateProgress"
        :word="actionWord"
        :sub="gateSub"
        :hit-title="phase === 'None' ? currentMode?.label : playAction.sub"
        :disabled="playAction.disabled"
        :status="status"
        @play="onPlay"
      />

      <!-- ===== TOP 5 ===== -->
      <HubTop5
        v-if="lay.top5"
        class="slot top5"
        :class="lay.top5.w > lay.top5.h ? 'is-h' : 'is-v'"
        :style="box(lay.top5)"
        :top="top"
        :flag="asset(roleAsset(theme, 'flag'))"
        @open="openChampion"
      />

      <!-- ===== 播报 ===== -->
      <HubLogPanel
        v-if="lay.log"
        class="slot log panel"
        :style="box(lay.log)"
        :word="theme.words.log"
        :entries="logTail"
      />

      <!-- ===== 好友 ===== -->
      <HubFriends
        v-if="lay.friends"
        class="slot friends"
        :class="`is-${theme.friends}`"
        :style="box(lay.friends)"
        :word="theme.words.friends"
        :friends="friends"
        :connected="lcs.isConnected"
      />

      <!-- ===== 战记 ===== -->
      <HubStrip
        v-if="lay.strip"
        class="slot strip"
        :style="box(lay.strip)"
        :seal="asset(roleAsset(theme, 'seal'))"
        :story="story"
        :version="as.version"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { buildBoardRows, lowSampleThreshold, topPicks } from '@shared/haru/aram-hero-board'
import {
  type HubRecord,
  onlineFriends,
  QUICK_CUSTOM,
  pickOwnedSkins,
  quickQueues,
  quickQueuesFromGameQueues,
  type HubGameQueueLike,
  summarizeRecentGames
} from '@shared/haru/hub'
import { type PrestigeArt, shuffleArts } from '@shared/haru/prestige-arts'
import {
  REGION_THEMES,
  type Box,
  pickRegion,
  regionModule,
  atmosDecor,
  cornerAsset,
  roleAsset,
  storyLine
} from '@shared/haru/hub-regions'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import { useElementSize, useIntervalFn } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import { LCU_PHASE_TEXT, mmss } from '@main-window/components/topbar/hint-status'
import { pushLog, useHaruLog } from '@main-window/composables/haru-log'
import { hubRegionLast, hubRegionPref } from '@main-window/composables/haru-prefs'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { regionEmblem } from '@main-window/components/region/emblems'
import HubFriends from './parts/HubFriends.vue'
import { errText } from './parts/hub-utils'
import HubGate from './parts/HubGate.vue'
import HubLogPanel from './parts/HubLogPanel.vue'
import HubModeTokens from './parts/HubModeTokens.vue'
import HubRecordCard from './parts/HubRecordCard.vue'
import HubRegionModule from './parts/HubRegionModule.vue'
import HubScene from './parts/HubScene.vue'
import HubSkinShowcase from './parts/HubSkinShowcase.vue'
import HubStrip from './parts/HubStrip.vue'
import HubTopBar from './parts/HubTopBar.vue'
import HubTop5 from './parts/HubTop5.vue'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ipc = useInstance(AkariIpcRenderer)
const as = useAppCommonStore()
const router = useRouter()
const message = useMessage()
const { entries } = useHaruLog()
const { status: tftStatus } = useTftClientStatus()

const champName = (id: number) => lcs.gameData.champions[id]?.name ?? `#${id}`

// ===== 时钟 =====
const nowTs = ref(Date.now())
useIntervalFn(() => (nowTs.value = Date.now()), 1000)

// ===== 战绩（本地最近一页，只在连上 / 换号 / 对局结束时读） =====
const record = shallowRef<HubRecord>(summarizeRecentGames([], null))
const recordLoading = ref(false)
const loadRecord = async (puuid: string) => {
  recordLoading.value = true
  try {
    const { data } = await lc.api.matchHistory.getMatchHistory(puuid, 0, 29)
    if (lcs.summoner.me?.puuid === puuid)
      record.value = summarizeRecentGames(data?.games?.games ?? [], puuid)
  } catch {
    // 读不到就保持空
  } finally {
    recordLoading.value = false
  }
}
watch(
  () =>
    [
      lcs.isConnected ? (lcs.summoner.me?.puuid ?? null) : null,
      lcs.gameflow.phase === 'EndOfGame'
    ] as const,
  ([puuid]) => {
    if (puuid) void loadRecord(puuid)
    else record.value = summarizeRecentGames([], null)
  },
  { immediate: true }
)

// ===== 核心：阶段 =====
const phase = computed(() => (lcs.isConnected ? (lcs.gameflow.phase ?? 'None') : 'Offline'))
const tftActive = computed(() => !!tftStatus.value?.clientActive)
const myChamp = computed(() => lcs.champSelect.currentChampion || 0)
const status = computed(() => {
  const p = phase.value
  const queue =
    lcs.gameflow.session?.gameData?.queue?.description ||
    lcs.gameflow.session?.gameData?.queue?.name ||
    ''
  if (p !== 'None' && p !== 'Offline') {
    let timer = ''
    let progress = 1
    if (p === 'Matchmaking' && typeof lcs.matchmaking.search?.timeInQueue === 'number') {
      const t = lcs.matchmaking.search.timeInQueue
      const est = lcs.matchmaking.search.estimatedQueueTime ?? 0
      timer = mmss(t)
      progress = est > 0 ? Math.min(1, t / est) : 0.25
      const sub = est > 0 ? `${queue}${queue ? ' · ' : ''}预计 ${mmss(est)}` : queue
      return { tone: 'live', label: '正在寻找对局', title: '匹配中', timer, sub, progress }
    }
    return {
      tone: 'live',
      label: '当前阶段',
      title: LCU_PHASE_TEXT[p] ?? p,
      timer,
      sub: queue,
      progress
    }
  }
  if (tftActive.value)
    return {
      tone: 'live',
      label: '当前阶段',
      title: '云顶',
      timer: '',
      sub: '云顶客户端已打开',
      progress: 1
    }
  if (p === 'None')
    return {
      tone: 'idle',
      label: '当前阶段',
      title: '待命',
      timer: '',
      sub: '在主界面 · 选个模式开房',
      progress: 0.12
    }
  return {
    tone: 'off',
    label: 'STANDBY',
    title: '待命',
    timer: '',
    sub: '等候召唤师',
    progress: 0
  }
})

// ===== 快速开房 / 房间操作 =====
const eligible = shallowRef<Set<number> | null>(null)
watch(
  () => lcs.isConnected,
  async (c) => {
    eligible.value = null
    if (!c) return
    try {
      const [a, b] = await Promise.all([
        lc.api.lobby.getEligiblePartyQueues(),
        lc.api.lobby.getEligibleSelfQueues()
      ])
      const self = new Set(b.data.filter((q) => q.eligible).map((q) => q.queueId))
      eligible.value = new Set(
        a.data.filter((q) => q.eligible && self.has(q.queueId)).map((q) => q.queueId)
      )
    } catch {
      eligible.value = null
    }
  },
  { immediate: true }
)
// 1.6.71：优先用客户端「当前开放」的队列列表（/lol-game-queues/v1/queues），读不到才退回游戏数据
const liveQueues = shallowRef<HubGameQueueLike[] | null>(null)
watch(
  () => lcs.isConnected,
  async (c) => {
    liveQueues.value = null
    if (!c) return
    try {
      const { data } = await lc.api.gameQueues.getQueues()
      liveQueues.value = (data ?? []) as unknown as HubGameQueueLike[]
    } catch {
      liveQueues.value = null
    }
  },
  { immediate: true }
)
const quick = computed(() =>
  liveQueues.value?.length
    ? quickQueuesFromGameQueues(liveQueues.value, eligible.value)
    : quickQueues(
        Object.values(lcs.gameData.queues ?? {}).map((q) => ({ id: q.id, name: q.name })),
        eligible.value
      )
)
const busy = ref(false)
const guard = async (fn: () => Promise<unknown>, fail: string) => {
  busy.value = true
  try {
    await fn()
  } catch (e) {
    message.warning(`${fail}：${errText(e)}`)
  } finally {
    busy.value = false
  }
}
// 1.6.73：开房失败时依次试同类的其他队列，并把客户端的原因写进播报
const createLobby = (queueId: number, label: string, candidates: number[] = [queueId]) =>
  guard(async () => {
    const ids = [queueId, ...candidates.filter((i) => i !== queueId)]
    let last: unknown = null
    for (const id of ids) {
      try {
        await lc.api.lobby.createQueueLobby(id)
        pushLog('LOBBY', `已创建房间 · ${label}`, 'ok')
        return
      } catch (e) {
        last = e
        pushLog('LOBBY', `队列 ${id} 建房失败：${errText(e)}`, 'warn')
      }
    }
    throw last
  }, '创建房间失败')

// 自定义房间：国服不同版本对字段要求不一样，按顺序试几种写法
const createCustom = () =>
  guard(async () => {
    const name = `${lcs.summoner.me?.gameName ?? '召唤师'}的房间`
    const tries: [string, number, string, string | null][] = [
      ['CLASSIC', 11, 'AllAllowed', ''],
      ['CLASSIC', 11, 'NotAllowed', ''],
      ['CLASSIC', 11, 'AllAllowed', null],
      ['PRACTICETOOL', 11, 'AllAllowed', '']
    ]
    let last: unknown = null
    for (const [mode, map, spec, pwd] of tries) {
      try {
        await lc.api.lobby.createCustomLobby(mode, map, spec, name, pwd, true)
        pushLog('LOBBY', mode === 'PRACTICETOOL' ? '已创建训练模式房间' : '已创建自定义房间', 'ok')
        return
      } catch (e) {
        last = e
        pushLog('LOBBY', `自定义房间（${mode}/${spec}）失败：${errText(e)}`, 'warn')
      }
    }
    throw last
  }, '创建自定义房间失败')

// 1.6.73：在房间里点别的模式直接切换（自定义 ↔ 排队房间要先退出当前房间）
const isCustomLobby = () => !!lcs.lobby.lobby?.gameConfig?.isCustom
const switchTo = async (m: (typeof modes.value)[number]) => {
  if (m.unavailable)
    return void message.info('英雄联盟客户端里没有开放云顶之弈队列，请在云顶之弈客户端里开房')
  if (m.custom || isCustomLobby()) {
    try {
      await lc.api.lobby.deleteLobby()
    } catch {
      // 已经不在房间里
    }
  }
  if (m.custom) await createCustom()
  else await createLobby(m.queueId, m.label, m.candidates)
}
// 进房间后把高亮的模式对上当前房间
watch(
  () => [lcs.lobby.lobby?.gameConfig?.queueId, lcs.lobby.lobby?.gameConfig?.isCustom] as const,
  ([q, custom]) => {
    if (custom) pickedMode.value = 'custom'
    else if (q) {
      const m = modes.value.find((x) => x.queueId === q || x.candidates?.includes(q))
      if (m) pickedMode.value = m.key
    }
  },
  { immediate: true }
)
const selectMode = (m: (typeof modes.value)[number]) => {
  if (busy.value) return
  const changed = pickedMode.value !== m.key
  pickedMode.value = m.key
  if (phase.value === 'Lobby' && changed) void switchTo(m)
}

const modes = computed(() => {
  const list: {
    key: string
    label: string
    short: string
    region: string
    queueId: number
    custom: boolean
    unavailable?: boolean
    candidates?: number[]
  }[] = quick.value.map((q) => ({ ...q, custom: false }))
  // 1.6.71：英雄联盟客户端里没开放云顶队列时（国服云顶在独立客户端）也保留令牌，点了给提示
  if (lcs.isConnected && !list.some((m) => m.key === 'tft'))
    list.push({
      key: 'tft',
      label: '云顶之弈',
      short: '云顶',
      region: 'bandlecity',
      queueId: 0,
      custom: false,
      unavailable: true
    })
  list.push({ ...QUICK_CUSTOM, queueId: 0, custom: true })
  return list
})
const pickedMode = ref('')
const currentMode = computed(
  () => modes.value.find((m) => m.key === pickedMode.value) ?? modes.value[0] ?? null
)
const playAction = computed(() => {
  const p = phase.value
  if (p === 'Offline') return { text: '未连接', sub: '启动客户端后可用', disabled: true }
  if (p === 'Lobby') return { text: '寻找对局', sub: '房间已就绪', disabled: busy.value }
  if (p === 'Matchmaking') return { text: '取消匹配', sub: '正在寻找对局', disabled: busy.value }
  if (p !== 'None') return { text: '对局进行中', sub: LCU_PHASE_TEXT[p] ?? p, disabled: true }
  return {
    text: '开始',
    sub: currentMode.value?.label ?? '',
    disabled: busy.value || !currentMode.value
  }
})
const onPlay = () => {
  const p = phase.value
  if (p === 'Lobby') return void startSearch()
  if (p === 'Matchmaking') return void cancelSearch()
  const m = currentMode.value
  if (p !== 'None' || !m) return
  void switchTo(m)
}
const startSearch = () => guard(() => lc.api.lobby.searchMatch(), '开始匹配失败')
const cancelSearch = () => guard(() => lc.api.lobby.deleteSearchMatch(), '取消匹配失败')

// ===== 播报 =====
const logTail = computed(() => entries.value.slice(-12))

// ===== 好友 =====
type FriendRow = {
  puuid: string
  gameName: string
  availability: string
  icon?: number
  lol?: { gameStatus?: string } | null
}
const rawFriends = shallowRef<FriendRow[]>([])
lc.onLcuEventVue<FriendRow[]>('/lol-chat/v1/friends', ({ eventType, data }) => {
  if (eventType === 'Update') rawFriends.value = data
  else if (eventType === 'Delete') rawFriends.value = []
})
watch(
  () => lcs.isConnected,
  async (c) => {
    if (!c) {
      rawFriends.value = []
      return
    }
    try {
      const { data } = await lc.api.chat.getFriends()
      rawFriends.value = data as unknown as FriendRow[]
    } catch {
      rawFriends.value = []
    }
  },
  { immediate: true }
)
const friends = computed(() => onlineFriends(rawFriends.value, 5))

// ===== 情报（国服榜，主进程有缓存） =====
const heroRank = shallowRef<AramHeroRank | null>(null)
void ipc
  .call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
  .then((r) => {
    if (r?.heroes.length) heroRank.value = r
  })
  .catch(() => {})
const top = computed(() => {
  const rows = buildBoardRows('tencent', [], heroRank.value?.heroes ?? []).rows
  return topPicks(rows, lowSampleThreshold(rows.map((r) => r.pickRate)), 5)
})
const openChampion = (id: number) =>
  void router.replace({ name: 'aram', query: { champion: String(id) } })

// ===== 1.6.68：我的皮肤（跟着选的英雄走；没选人时用近期本命） =====
// 1.6.71：皮肤跟着当前英雄走（大乱斗随机到的 / 手选的 / 换过的），进游戏后也保持这局的英雄和皮肤，
// 不再在没有英雄时轮播
const lastChamp = ref(0)
const lastSkinId = ref<number | null>(null)
watch(
  () => lcs.champSelect.currentChampion || 0,
  (c) => {
    if (c > 0) {
      if (c !== lastChamp.value) lastSkinId.value = null
      lastChamp.value = c
    }
  },
  { immediate: true }
)
watch(
  () => lcs.champSelect.skinSelectorInfo?.selectedSkinId ?? null,
  (id) => {
    if (id && myChamp.value) lastSkinId.value = id
  },
  { immediate: true }
)
watch(
  () => lcs.isConnected,
  (c) => {
    if (!c) {
      lastChamp.value = 0
      lastSkinId.value = null
    }
  }
)
// 1.6.75：开着游戏时启动 Haru（没经过选人）也能拿到这局的英雄
const gameChamp = computed(() => {
  const gd = lcs.gameflow.session?.gameData
  const puuid = lcs.summoner.me?.puuid
  if (!gd || !puuid) return 0
  return (
    gd.playerChampionSelections?.find((p) => p.puuid === puuid)?.championId ||
    [...(gd.teamOne ?? []), ...(gd.teamTwo ?? [])].find((p) => p.puuid === puuid)?.championId ||
    0
  )
})
const skinChamp = computed(() =>
  lcs.isConnected
    ? myChamp.value || lastChamp.value || gameChamp.value || record.value.topChampion?.id || 0
    : 0
)
const equippedSkin = computed(() =>
  myChamp.value
    ? (lcs.champSelect.skinSelectorInfo?.selectedSkinId ?? lastSkinId.value)
    : skinChamp.value === lastChamp.value
      ? lastSkinId.value
      : null
)
const skinData = shallowRef<{ champ: number; items: ChampionSkinItem[]; owned: boolean }>({
  champ: 0,
  items: [],
  owned: true
})
watch(
  () => [skinChamp.value, lcs.summoner.me?.summonerId ?? 0] as const,
  async ([champ, sid]) => {
    if (!champ || !sid) {
      skinData.value = { champ: 0, items: [], owned: true }
      return
    }
    if (skinData.value.champ === champ && skinData.value.items.length) return
    let items: ChampionSkinItem[] = []
    let owned = true
    try {
      const { data } = await lc.api.champions.getChampionSkins(sid, champ)
      items = data ?? []
    } catch {
      items = []
    }
    // 拿不到已拥有皮肤（接口失败或这个英雄一个都没有）时，用游戏数据里这个英雄的皮肤：
    // 正在用的那款 + 经典，保证展示的一定是当前英雄
    if (!items.some((s) => s?.ownership?.owned)) {
      try {
        const { data } = await lc.api.gameData.getChampDetails(champ)
        const all = (data?.skins ?? []) as unknown as ChampionSkinItem[]
        const pick = all.filter((s) => s.isBase || s.id === equippedSkin.value)
        items = (pick.length ? pick : all.slice(0, 1)).map((s) => ({
          ...s,
          ownership: { owned: true }
        }))
        owned = false
      } catch {
        // 保持空
      }
    }
    if (skinChamp.value === champ) skinData.value = { champ, items, owned }
  },
  { immediate: true }
)
const mySkins = computed(() => {
  const r = pickOwnedSkins(skinData.value.items, equippedSkin.value, 3)
  return skinData.value.owned ? r : { total: 0, list: r.list }
})
// 换了皮肤但兜底列表里没有它：重新取一次
watch(equippedSkin, (id) => {
  if (id && !skinData.value.owned && !skinData.value.items.some((s) => s.id === id))
    skinData.value = { ...skinData.value, items: [] }
})
const pickedSkin = ref(0)
watch(skinChamp, () => (pickedSkin.value = 0))
const shownSkin = computed(
  () =>
    mySkins.value.list.find((s) => s.id === pickedSkin.value) ??
    mySkins.value.list.find((s) => s.id === equippedSkin.value) ??
    mySkins.value.list[0] ??
    null
)

// 没连接 / 没皮肤数据时，皮肤展示位用女英雄臻彩原画（1.6.67 规则）
const arts = shallowRef<PrestigeArt[]>([])
const artIdx = ref(0)
void ipc
  .call<PrestigeArt[]>(TENCENT_DATA_NAMESPACE, 'getPrestigeArts')
  .then((list) => {
    if (list?.length) arts.value = shuffleArts(list)
  })
  .catch(() => {})
useIntervalFn(() => (artIdx.value = artIdx.value + 1), 30_000)
const prestigeCards = computed(() => {
  const list = arts.value
  if (!list.length) return []
  return [0, 1, 2].map((k) => list[(artIdx.value + k) % list.length])
})
const skinLabel = (name: string) => {
  // 1.6.75：皮肤名里带的可能是英雄名也可能是称号（如「冰雪女神 辛德拉」），两个都去掉
  const c = champName(skinChamp.value)
  if (name.includes(c)) return name.replace(c, '').trim() || name
  const i = name.lastIndexOf(' ')
  return i > 0 ? name.slice(0, i).trim() : name
}

// ===== 1.6.69：城邦主题 =====
const wmr = useInstance(WindowManagerRenderer)
const wmHint = useGameHintWindowStore()
const regionKey = computed(() =>
  pickRegion({
    manual: hubRegionPref.value,
    // 1.6.75：和英雄旗用同一个英雄（选人结束、进游戏后也跟着这局的英雄），之前进游戏后退回常用英雄
    championId: skinChamp.value || 0,
    last: hubRegionLast.value,
    now: nowTs.value
  })
)
watch(
  regionKey,
  (k) => {
    hubRegionLast.value = k
    // 1.6.75：对局内提示卡片跟着换城邦样式
    if (wmHint.settings.region !== k) void wmr.gameHintWindow.setRegion(k)
  },
  { immediate: true }
)
const theme = computed(() => REGION_THEMES[regionKey.value])
const lay = computed(() => theme.value.layout)

// 素材：每个城邦一套（打包时已压缩成 webp），只有当前城邦的图会被请求
const ASSETS = import.meta.glob('../../assets/hub/regions/*/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const asset = (a: string) => ASSETS[`../../assets/hub/regions/${regionKey.value}/${a}.webp`] ?? ''
// 1.6.79：城邦角饰（8 城邦专属，其余用金纹 / 月桂）和氛围件
const CORNER_URLS = import.meta.glob('../../assets/hub/corners/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
// 1.6.81：城邦专属氛围件（<城邦>-<种类>.webp）优先，没有时用通用件
const ATMOS_URLS = import.meta.glob('../../assets/hub/atmos/*.webp', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const cornerUrl = computed(
  () =>
    CORNER_URLS[`../../assets/hub/corners/${cornerAsset(regionKey.value)}.webp`] ??
    asset(roleAsset(theme.value, 'corner'))
)
const atmos = computed(() => atmosDecor(theme.value))
const sceneDecor = computed(() => theme.value.decor.map((d) => ({ ...d, src: asset(d.a) })))
const sceneAtmos = computed(() =>
  atmos.value.map((d) => ({
    ...d,
    src:
      ATMOS_URLS[`../../assets/hub/atmos/${regionKey.value}-${d.a}.webp`] ??
      ATMOS_URLS[`../../assets/hub/atmos/${d.a}.webp`]
  }))
)

// 舞台 1280×760 等比缩放进窗口，内容永远不会溢出
const wrap = ref<HTMLElement>()
const { width: ww, height: wh } = useElementSize(wrap)
const scale = computed(() => {
  const s = Math.min((ww.value || 1280) / 1280, (wh.value || 760) / 760)
  return Number.isFinite(s) && s > 0 ? s : 1
})
const stageStyle = computed(() => ({
  transform: `translate(-50%, -50%) scale(${scale.value})`
}))
const box = (b: Box | null) =>
  b ? { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` } : undefined
const vars = computed(() => {
  const p = theme.value.palette
  return {
    '--rg-accent': p.accent,
    '--rg-accent2': p.accent2,
    '--rg-panel': p.panel,
    '--rg-ink': p.ink,
    '--rg-sky1': p.sky[0],
    '--rg-sky2': p.sky[1],
    '--rg-corner': `url(${cornerUrl.value})`
  }
})

const mod = computed(() => regionModule(theme.value.module, record.value, nowTs.value))
const story = computed(() => storyLine(theme.value, record.value))

const actionWord = computed(() =>
  phase.value === 'None'
    ? theme.value.words.start
    : phase.value === 'Matchmaking'
      ? theme.value.words.cancel
      : playAction.value.text
)
// 1.6.75：光环小字和上面的牌子重复时不显示（之前对局中写了三遍）
const gateSub = computed(() => {
  const t = phase.value === 'None' ? currentMode.value?.label : playAction.value.sub
  if (!t || t === actionWord.value || t === status.value.title || t === status.value.label)
    return ''
  return t
})
const gateProgress = computed(() => Math.max(0.02, Math.min(1, status.value.progress)))
</script>
<style scoped src="./parts/hub-panel.css"></style>
<style scoped src="./parts/hub-common.css"></style>
<style scoped>
/* 1.6.69：城邦场景。所有尺寸以 1280×760 舞台为准，整体缩放。
   字体跟随应用（不另配书法 / 衬线字），标题靠字重、字距和金属渐变区分。 */
.rg-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rg-sky2);
  color: var(--rg-ink);
  user-select: none;
}
.stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1280px;
  height: 760px;
  transform-origin: center center;
}

/* ===== 面板材质 ===== */
.slot {
  position: absolute;
  z-index: 3;
  box-sizing: border-box;
}

/* ===== 英雄旗 ===== */
.banner__cloth {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 18%;
  background: var(--flag) center top / 100% 100% no-repeat;
  filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.5));
}
.banner__icon {
  width: 58px;
  height: 58px;
  border: 2px solid var(--rg-accent2);
  box-shadow: 0 0 14px rgba(0, 0, 0, 0.6);
}
.banner__txt {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 10px;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
}
.banner__txt b {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.1em;
}
.banner.is-v .banner__txt b {
  writing-mode: vertical-rl;
  letter-spacing: 0.25em;
  max-height: 150px;
  overflow: hidden;
  padding: 8px 4px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.38);
}
.banner__txt small {
  margin-top: 6px;
  font-size: 11px;
  color: var(--rg-accent2);
  text-align: center;
  max-width: 90%;
}
/* 1.6.75：竖旗上皮肤名放在英雄名上面、单行，不再折行掉到旗尾外面 */
.banner.is-v .banner__txt {
  width: 100%;
}
.banner.is-v .banner__txt small {
  order: -1;
  margin: 0 0 6px;
  max-width: 78%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 1px 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.45);
}
.banner.is-h .banner__cloth {
  flex-direction: row;
  justify-content: flex-start;
  gap: 12px;
  padding: 0 18px;
  background: var(--rg-panel);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  border-radius: 6px;
}
.banner.is-h .banner__txt {
  align-items: flex-start;
  margin: 0;
}
.banner.is-h .banner__txt small {
  text-align: left;
}

/* ===== 专属模块 ===== */
.module {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}
.module.is-h {
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: auto auto;
  column-gap: 12px;
  padding: 8px 14px;
}

/* ===== 模式令牌 ===== */
.modes {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* ===== 匹配之门 ===== */
.gate {
  z-index: 3;
}

/* ===== 战记 ===== */
.strip {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 18px 0 8px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--rg-panel) 8%,
    var(--rg-panel) 92%,
    transparent
  );
  border-top: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
}
</style>
