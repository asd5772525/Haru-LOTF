<template>
  <!-- 1.6.83：指挥台「城邦」rg6 构图：没有面板，信息画在场景物件上，每个城邦一份构图。
       城邦 = 拿到的英雄的出身（存下来，拿到新英雄前不变）；舞台 1280×760 等比缩放；
       中央核心点一下 = 用当前 / 上次的模式开始匹配（城邦里不再有选模式 / 快速建房）。 -->
  <div
    ref="wrap"
    class="rg-wrap"
    :class="[`m-${theme.material}`, `r-${theme.key}`]"
    :style="vars"
    @pointermove="onPointer"
    @pointerleave="resetPointer"
  >
    <div class="stage" :style="stageStyle">
      <!-- ===== 场景（L0 远景 / L1 主建筑 / L2 前景，都在物件下面） ===== -->
      <HubScene
        :layers="layers"
        :particle="theme.particle"
        :name="theme.name"
        :latin="theme.latin"
        :place="theme.place"
        :landmark="comp.landmark"
        :center="coreCenter"
        :switching="switching"
      />

      <!-- ===== 顶部：身份 / 城邦 / 开关 ===== -->
      <HubTopBar :theme="theme" :crest="regionEmblem(regionKey)" :now="nowTs" />

      <!-- ===== 场景物件：皮肤 / 战绩 / 前五 / 播报 / 好友 ===== -->
      <RegionComposition
        :region-key="regionKey"
        :comp="comp"
        :data="stageData"
        :connected="lcs.isConnected"
        @pick="onPickSkin"
        @open="openChampion"
        @history="goMyHistory"
      />

      <!-- ===== 中央核心 ===== -->
      <HubCore
        :box="core"
        :base="layers?.core.base ?? ''"
        :ring="layers?.core.ring ?? ''"
        :emblem="layers?.core.emblem ?? ''"
        :ready="layers?.core.ready ?? ''"
        :state="coreState"
        :busy="busy"
        :label="coreText.label"
        :status="coreText.status"
        @activate="onCore"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { useGameResourceProvider } from '@renderer-shared/providers/game-resource'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { buildBoardRows, lowSampleThreshold, topPicks } from '@shared/haru/aram-hero-board'
import {
  type HubRecord,
  onlineFriends,
  quickQueues,
  quickQueuesFromGameQueues,
  type HubGameQueueLike,
  summarizeRecentGames
} from '@shared/haru/hub'
import { REGION_THEMES, type Box } from '@shared/haru/hub-regions'
import { regionComp } from '@shared/haru/hub-regions/comp'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import { useElementSize, useIntervalFn, useLocalStorage } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import { LCU_PHASE_TEXT, mmss } from '@main-window/components/topbar/hint-status'
import { pushLog, useHaruLog } from '@main-window/composables/haru-log'
import { useHubRegion } from '@main-window/composables/hub-region'
import { useCreateLobby } from '@main-window/composables/useCreateLobby'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { regionEmblem } from '@main-window/components/region/emblems'
import { errText } from './parts/hub-utils'
import { useHubSkins } from './useHubSkins'
import HubCore, { type CoreState } from './parts/HubCore.vue'
import HubScene from './parts/HubScene.vue'
import HubTopBar from './parts/HubTopBar.vue'
import RegionComposition from './objects/RegionComposition.vue'
import type { StageData } from './objects/types'
import { type HubLayerSet, decodeImages, loadHubLayers } from './layers'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ipc = useInstance(AkariIpcRenderer)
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
const { create: createLobbyVia } = useCreateLobby()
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
        await createLobbyVia(id)
        pushLog('LOBBY', `已创建房间 · ${label}`, 'ok')
        return
      } catch (e) {
        last = e
        pushLog('LOBBY', `队列 ${id} 建房失败：${errText(e)}`, 'warn')
      }
    }
    throw last
  }, '创建房间失败')

// 1.6.73：在房间里点别的模式直接切换（自定义 ↔ 排队房间要先退出当前房间）
const isCustomLobby = () => !!lcs.lobby.lobby?.gameConfig?.isCustom
const switchTo = async (m: (typeof modes.value)[number]) => {
  if (m.unavailable)
    return void message.info('英雄联盟客户端里没有开放云顶之弈队列，请在云顶之弈客户端里开房')
  // 1.6.82：指挥台不再建自定义房间；人在自定义房间里时先退出再建排队房间
  if (isCustomLobby()) {
    try {
      await lc.api.lobby.deleteLobby()
    } catch {
      // 已经不在房间里
    }
  }
  await createLobby(m.queueId, m.label, m.candidates)
}
// 进房间后把高亮的模式对上当前房间
watch(
  () => [lcs.lobby.lobby?.gameConfig?.queueId, lcs.lobby.lobby?.gameConfig?.isCustom] as const,
  ([q, custom]) => {
    if (!custom && q) {
      const m = modes.value.find((x) => x.queueId === q || x.candidates?.includes(q))
      if (m) pickedMode.value = m.key
    }
  },
  { immediate: true }
)
const modes = computed(() => {
  const list: {
    key: string
    label: string
    short: string
    region: string
    queueId: number
    unavailable?: boolean
    candidates?: number[]
  }[] = quick.value.map((q) => ({ ...q }))
  // 1.6.71：英雄联盟客户端里没开放云顶队列时（国服云顶在独立客户端）也保留令牌，点了给提示
  if (lcs.isConnected && !list.some((m) => m.key === 'tft'))
    list.push({
      key: 'tft',
      label: '云顶之弈',
      short: '云顶',
      region: 'bandlecity',
      queueId: 0,
      unavailable: true
    })
  return list
})
// 1.6.83：城邦里不再选模式；核心用「当前房间的模式 / 上次用的模式」，存本机
const pickedMode = useLocalStorage('haru-hub-last-mode', '')
const currentMode = computed(
  () => modes.value.find((m) => m.key === pickedMode.value) ?? modes.value[0] ?? null
)
// ===== 1.6.82：中央核心（开始匹配 / 取消匹配 / 接受对局；拒绝不在核心上） =====
const accepted = computed(() => lcs.matchmaking.readyCheck?.playerResponse === 'Accepted')
const coreState = computed<CoreState>(() => {
  const p = phase.value
  if (p === 'Offline') return 'off'
  if (p === 'ReadyCheck') return accepted.value ? 'game' : 'ready'
  if (p === 'Matchmaking') return 'queue'
  if (p === 'None' || p === 'Lobby') return currentMode.value ? 'idle' : 'off'
  return 'game'
})
const coreText = computed(() => {
  const p = phase.value
  const m = currentMode.value?.label ?? ''
  const v = comp.value.verb
  if (busy.value) return { label: '处理中', status: '处理中…' }
  switch (coreState.value) {
    case 'off':
      return p === 'Offline'
        ? { label: '未连接客户端', status: '未连接客户端' }
        : { label: '没有可用模式', status: '没有可用模式' }
    case 'ready':
      return { label: '接受对局', status: `对局已找到 · ${v} · 接受` }
    case 'queue':
      return {
        label: '取消匹配',
        status: `匹配中${status.value.timer ? ` ${status.value.timer}` : ''} · ${v} · 取消`
      }
    case 'idle':
      return p === 'Lobby'
        ? { label: '开始匹配', status: `${v} · 开始匹配 · 房间已就绪` }
        : { label: `开始匹配：${m}`, status: `${v} · 开始匹配${m ? ` · ${m}` : ''}` }
    default:
      return p === 'ReadyCheck'
        ? { label: '已接受', status: '已接受 · 等待其他玩家' }
        : { label: LCU_PHASE_TEXT[p] ?? p, status: LCU_PHASE_TEXT[p] ?? p }
  }
})
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const onCore = () => {
  if (busy.value) return
  const st = coreState.value
  if (st === 'ready') return void guard(() => lc.api.matchmaking.accept(), '接受对局失败')
  if (st === 'queue') return void cancelSearch()
  if (st !== 'idle') return
  if (phase.value === 'Lobby') return void startSearch()
  const m = currentMode.value
  if (!m) return
  if (m.unavailable)
    return void message.info('英雄联盟客户端里没有开放云顶之弈队列，请在云顶之弈客户端里开房')
  // 大厅：先建房再直接开始匹配（刚建好的房间偶尔要等一下才能排）
  void (async () => {
    await switchTo(m)
    if (lcs.gameflow.phase !== 'Lobby' && !lcs.lobby.lobby) return
    await guard(async () => {
      try {
        await lc.api.lobby.searchMatch()
      } catch {
        await sleep(700)
        await lc.api.lobby.searchMatch()
      }
    }, '开始匹配失败')
  })()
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
const goMyHistory = () => void router.replace({ name: 'player-tabs' })
const openChampion = (id: number) =>
  void router.replace({ name: 'aram', query: { champion: String(id) } })

// ===== 1.6.68：我的皮肤（1.6.95 拆到 useHubSkins） =====
const { skinChamp, equippedSkin, skinData, mySkins, canApplySkin, onPickSkin, skinLabel } =
  useHubSkins({
    myChamp,
    phase,
    topChampionId: () => record.value.topChampion?.id || 0,
    champName,
    guard
  })

// ===== 1.6.82：城邦（拿到的英雄的出身，存在本机；App 里 useHubRegionSync 负责记下来） =====
const regionKey = useHubRegion()
const theme = computed(() => REGION_THEMES[regionKey.value] ?? REGION_THEMES.runeterra)
const comp = computed(() => regionComp(regionKey.value))

// 分层素材：只加载当前城邦那一份；切换时先解码大图再换，换的时候放 ~1s 印环动画（首次进入不放）
const layers = shallowRef<HubLayerSet | null>(null)
const switching = ref(false)
const reducedMotion =
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let switchTimer: ReturnType<typeof setTimeout> | undefined
let loadSeq = 0
watch(
  regionKey,
  async (k, old) => {
    const seq = ++loadSeq
    let set: HubLayerSet | null = null
    try {
      set = await loadHubLayers(k)
      await decodeImages([set.bg, set.landmark, set.fg, set.core.base, set.core.emblem])
    } catch {
      set = null
    }
    if (seq !== loadSeq) return
    if (!set) {
      try {
        set = await loadHubLayers('runeterra')
      } catch {
        return
      }
    }
    layers.value = set
    if (old && old !== k && !reducedMotion) {
      clearTimeout(switchTimer)
      switching.value = false
      requestAnimationFrame(() => {
        switching.value = true
        switchTimer = setTimeout(() => (switching.value = false), 1000)
      })
    }
  },
  { immediate: true }
)
onBeforeUnmount(() => clearTimeout(switchTimer))

const core = computed<Box>(() => {
  const c = comp.value.core
  return { x: c.x, y: c.y, w: c.size, h: c.size }
})
const coreCenter = computed(() => ({
  x: core.value.x + core.value.w / 2,
  y: core.value.y + core.value.h / 2
}))

// 鼠标视差：只改 CSS 变量（transform），每帧最多一次
let raf = 0
let pend: [number, number] = [0, 0]
const onPointer = (e: PointerEvent) => {
  if (reducedMotion || !wrap.value) return
  const r = wrap.value.getBoundingClientRect()
  pend = [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2]
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0
      wrap.value?.style.setProperty('--px', pend[0].toFixed(3))
      wrap.value?.style.setProperty('--py', pend[1].toFixed(3))
    })
}
const resetPointer = () => {
  pend = [0, 0]
  wrap.value?.style.setProperty('--px', '0')
  wrap.value?.style.setProperty('--py', '0')
}
onBeforeUnmount(() => cancelAnimationFrame(raf))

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
const vars = computed(() => {
  const p = theme.value.palette
  return {
    '--rg-accent': p.accent,
    '--rg-accent2': p.accent2,
    '--rg-panel': p.panel,
    '--rg-ink': p.ink,
    '--rg-sky1': p.sky[0],
    '--rg-sky2': p.sky[1]
  }
})

// ===== 1.6.83：给场景物件的展示数据（物件组件不碰 store） =====
const resources = useGameResourceProvider()
const as = useAppCommonStore()
const lcuUrl = (path?: string | null) => (path ? (resources.assets.resolve(path) ?? '') : '')
const champIcon = (id: number) => {
  const r = resources.champions.icon(id)
  if (!r?.iconPath) return ''
  return r.source === 'url' ? r.iconPath : lcuUrl(r.iconPath)
}
const RARITY: Record<string, string> = {
  kEpic: '史诗',
  kLegendary: '传说',
  kMythic: '神话',
  kUltimate: '终极',
  kTranscendent: '超凡',
  kExalted: '至臻'
}
/** 加载图：客户端给的 loadScreenPath；没有就用 Data Dragon 的同款（http 缓存，不打包） */
const loadArt = (s: ChampionSkinItem) => {
  if (s.loadScreenPath) return lcuUrl(s.loadScreenPath)
  const alias = lcs.gameData.champions[skinData.value.champ]?.alias
  return alias
    ? `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${alias}_${s.id % 1000}.jpg`
    : ''
}
const streakText = (s: number) =>
  s >= 2 ? `${s} 连胜` : s <= -2 ? `${-s} 连败` : s > 0 ? '上把赢' : s < 0 ? '上把输' : '-'
const pct = (r: number | null | undefined) =>
  typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-'
const stageData = computed<StageData>(() => {
  const rec = record.value
  const games = rec.games.slice(0, 10)
  const wins = games.filter((g) => g.win).length
  const [k, d, a] = games.reduce(
    (t, g) => [t[0] + g.kills, t[1] + g.deaths, t[2] + g.assists],
    [0, 0, 0]
  )
  return {
    champName: skinChamp.value ? champName(skinChamp.value) : '',
    skins: mySkins.value.list.map((s) => ({
      id: s.id,
      name: s.isBase ? '经典' : skinLabel(s.name),
      tier: s.isBase ? '经典' : (RARITY[s.rarity ?? ''] ?? '已拥有'),
      art: loadArt(s),
      on: s.id === equippedSkin.value
    })),
    skinTotal: mySkins.value.total,
    canApply: canApplySkin.value,
    // 近十场：只算最近 10 局（连胜沿用摘要）
    record: {
      wins,
      total: games.length,
      kda: ((k + a) / Math.max(1, d)).toFixed(1),
      games: games.map((g) => g.win),
      streak: streakText(rec.streak),
      empty: games.length ? '' : recordLoading.value ? '读取中…' : '连上客户端后显示'
    },
    top5: top.value.map((r) => ({
      id: r.id,
      name: champName(r.id),
      wr: pct(r.winRate),
      icon: champIcon(r.id)
    })),
    log: logTail.value
      .slice(-3)
      .reverse()
      .map((e) => e.text),
    friends: friends.value.map((f) => ({
      id: f.puuid,
      name: as.settings.streamerMode ? '召唤师' : f.gameName,
      status: f.statusText,
      tone: f.statusText === '游戏中' ? 'warn' : f.statusText === '离开' ? 'off' : 'ok',
      icon: f.icon ? lcuUrl(`/lol-game-data/assets/v1/profile-icons/${f.icon}.jpg`) : ''
    })),
    obj: layers.value?.obj ?? {}
  }
})
</script>
<style scoped>
/* 1.6.83：城邦场景。所有尺寸以 1280×760 舞台为准，整体缩放；远景铺到舞台外。 */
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
</style>
