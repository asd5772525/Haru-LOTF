<template>
  <!-- 1.6.66：指挥台 v2。布局：顶部指挥条（身份 / 在线状态 / 开关）→ 三栏（战绩 · 核心 · 播报好友）→ 情报 + 系统 → 滚动数据条 -->
  <div class="deck">
    <div class="deck__bg" aria-hidden="true">
      <div class="deck__grid" />
      <div class="deck__scan" />
    </div>

    <!-- ===== 指挥条 ===== -->
    <header class="bar hud">
      <div class="bar__id">
        <div class="bar__avatar">
          <LcuImage v-if="me" :src="profileIconUri(me.profileIconId)" class="bar__icon" />
          <span v-else class="bar__icon bar__icon--empty">?</span>
          <i class="bar__led" :class="`is-${availability?.tone ?? 'off'}`" />
        </div>
        <div class="bar__who">
          <b>
            <StreamerModeMaskedText v-if="me">{{ me.gameName }}</StreamerModeMaskedText>
            <template v-else>未连接</template>
          </b>
          <small v-if="me">LV.{{ me.summonerLevel }} · #{{ me.tagLine }}</small>
          <small v-else>等候召唤师</small>
        </div>
        <!-- 在线状态 -->
        <div v-if="lcs.isConnected" ref="statusEl" class="bar__status">
          <button
            class="chip-btn"
            :class="`is-${availability?.tone ?? 'off'}`"
            @click="statusOpen = !statusOpen"
          >
            <i class="dot" />{{ availability?.label ?? '状态' }}
            <svg viewBox="0 0 10 10" width="8" height="8">
              <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4" />
            </svg>
          </button>
          <div v-if="statusOpen" class="pop">
            <div class="pop__title">// 在线状态</div>
            <button
              v-for="a in HUB_AVAILABILITY"
              :key="a.value"
              class="pop__item"
              :class="{ 'is-on': lcs.chat.me?.availability === a.value }"
              @click="setAvailability(a.value)"
            >
              <i class="dot" :class="`is-${a.tone}`" />{{ a.label }}
            </button>
            <div class="pop__title">// 签名</div>
            <div class="pop__msg">
              <input
                v-model="statusMsg"
                maxlength="60"
                placeholder="写点什么，好友能看到"
                @keydown.enter="saveStatusMsg"
              />
              <button @click="saveStatusMsg">保存</button>
            </div>
          </div>
        </div>
      </div>

      <div class="bar__title">
        <span class="glitch" data-text="HARU // COMMAND DECK">HARU // COMMAND DECK</span>
        <small
          >{{ clockDate }} · <b>{{ clock }}</b></small
        >
      </div>

      <div class="bar__toggles">
        <button
          class="tog"
          :class="{ 'is-on': ags.settings.autoAcceptEnabled }"
          @click="toggleAccept"
        >
          <i />自动接受
        </button>
        <button class="tog" :class="{ 'is-on': !ass.temporarilyDisabled }" @click="toggleSelect">
          <i />自动选人
        </button>
        <button class="tog" :class="{ 'is-on': as.settings.streamerMode }" @click="toggleStreamer">
          <i />主播模式
        </button>
      </div>
    </header>

    <div class="deck__main">
      <!-- ===== 左：战绩 ===== -->
      <section class="panel hud rec">
        <header class="panel__head">
          <em>01</em>COMBAT RECORD<small>近 {{ record.total || 20 }} 场</small>
        </header>
        <template v-if="record.total">
          <div class="rec__top">
            <div class="ring">
              <svg viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" class="ring__bg" />
                <circle cx="50" cy="50" r="42" class="ring__ticks" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  class="ring__fg"
                  :class="winRate >= 0.5 ? 'good' : 'bad'"
                  :stroke-dasharray="`${(winRate * 264).toFixed(1)} 264`"
                />
              </svg>
              <div class="ring__txt">
                <b :class="winRate >= 0.5 ? 'good' : 'bad'"
                  >{{ Math.round(winRate * 100) }}<i>%</i></b
                >
                <small>WIN RATE</small>
              </div>
            </div>
            <dl class="stats">
              <div>
                <dt>战绩</dt>
                <dd>{{ record.wins }}<i>W</i> {{ record.total - record.wins }}<i>L</i></dd>
              </div>
              <div>
                <dt>KDA</dt>
                <dd>{{ record.kda.toFixed(1) }}</dd>
              </div>
              <div>
                <dt>状态</dt>
                <dd :class="record.streak > 0 ? 'gold' : record.streak < 0 ? 'bad' : ''">
                  {{ streakText }}
                </dd>
              </div>
            </dl>
          </div>
          <div class="rec__label">最近 10 场</div>
          <div class="rec__tiles">
            <div
              v-for="g in record.games.slice(0, 10)"
              :key="g.gameId"
              class="tile"
              :class="g.win ? 'w' : 'l'"
              :title="`${champName(g.championId)} · ${modeLabel(g.mode)} · ${g.kills}/${g.deaths}/${g.assists}`"
            >
              <ChampionIcon class="tile__img" :champion-id="g.championId" />
              <span>{{ g.kills }}/{{ g.deaths }}/{{ g.assists }}</span>
            </div>
          </div>
          <div v-if="record.topChampion" class="rec__main">
            <ChampionIcon class="rec__main-img" :champion-id="record.topChampion.id" />
            <div>
              <small>近期本命</small>
              <b>{{ champName(record.topChampion.id) }}</b>
            </div>
            <span
              >{{ record.topChampion.games }} 场 ·
              {{ pct(record.topChampion.wins / record.topChampion.games) }}</span
            >
          </div>
          <button class="link" @click="goMyHistory">完整战绩 →</button>
        </template>
        <p v-else class="empty">
          {{
            lcs.isConnected
              ? recordLoading
                ? 'LOADING…'
                : '最近没有对局记录'
              : 'NO SIGNAL · 连上客户端后显示'
          }}
        </p>
      </section>

      <!-- ===== 中：核心 ===== -->
      <section class="core" :class="`is-${status.tone}`">
        <div class="core__stage">
          <div class="core__radar" />
          <svg class="core__ring" viewBox="0 0 400 400" aria-hidden="true">
            <defs>
              <linearGradient id="hubArc" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#3fd0c2" />
                <stop offset="1" stop-color="#5cc8ff" />
              </linearGradient>
            </defs>
            <circle cx="200" cy="200" r="194" class="c-dots" />
            <circle cx="200" cy="200" r="178" class="c-thin" />
            <circle
              cx="200"
              cy="200"
              r="178"
              class="c-progress"
              :stroke-dasharray="`${(status.progress * 1118).toFixed(1)} 1118`"
            />
            <circle cx="200" cy="200" r="160" class="c-ticks" />
            <circle cx="200" cy="200" r="160" class="c-spin" stroke-dasharray="120 885" />
            <circle cx="200" cy="200" r="140" class="c-gold" stroke-dasharray="40 18" />
            <circle cx="200" cy="200" r="122" class="c-inner" />
            <g class="c-cross">
              <line x1="200" y1="0" x2="200" y2="22" />
              <line x1="200" y1="378" x2="200" y2="400" />
              <line x1="0" y1="200" x2="22" y2="200" />
              <line x1="378" y1="200" x2="400" y2="200" />
            </g>
          </svg>
          <div class="core__body">
            <small class="core__label">STATUS · 当前阶段</small>
            <b class="core__text">{{ status.title }}</b>
            <span v-if="status.timer" class="core__timer">{{ status.timer }}</span>
            <span v-if="status.sub" class="core__sub">{{ status.sub }}</span>
          </div>
          <span class="core__tag core__tag--tl" :class="{ ok: lcs.isConnected }"
            >LCU · {{ lcs.isConnected ? 'LINK' : 'STANDBY' }}</span
          >
          <span class="core__tag core__tag--tr" :class="{ ok: tftActive }"
            >TFT · {{ tftActive ? 'LINK' : 'IDLE' }}</span
          >
        </div>

        <!-- 情境操作 -->
        <div class="core__actions">
          <template v-if="phase === 'None' && lcs.isConnected">
            <div class="act-title">// 快速开房</div>
            <div class="act-grid">
              <button
                v-for="q in quick"
                :key="q.key"
                class="act"
                :disabled="busy"
                @click="createLobby(q.queueId, q.label)"
              >
                {{ q.label }}
              </button>
            </div>
          </template>
          <template v-else-if="phase === 'Lobby'">
            <div class="act-grid act-grid--2">
              <button class="act act--primary" :disabled="busy" @click="startSearch">
                开始匹配
              </button>
              <button class="act" :disabled="busy" @click="leaveLobby">解散房间</button>
            </div>
          </template>
          <template v-else-if="phase === 'Matchmaking'">
            <div class="act-grid act-grid--1">
              <button class="act act--warn" :disabled="busy" @click="cancelSearch">取消匹配</button>
            </div>
          </template>
          <template v-else-if="phase === 'ChampSelect'">
            <div class="act-grid act-grid--2">
              <button v-if="myChamp" class="act act--primary" @click="openChampion(myChamp)">
                {{ champName(myChamp) }} 出装
              </button>
              <button class="act" @click="router.replace({ name: 'ongoing-game' })">
                双方战绩
              </button>
            </div>
          </template>
          <template v-else-if="['GameStart', 'InProgress', 'Reconnect'].includes(phase)">
            <div class="act-grid act-grid--1">
              <button class="act act--primary" @click="router.replace({ name: 'ongoing-game' })">
                查看当前对局
              </button>
            </div>
          </template>
          <template v-else-if="tftActive">
            <div class="act-grid act-grid--1">
              <button class="act act--primary" @click="router.replace({ name: 'tft' })">
                打开云顶阵容
              </button>
            </div>
          </template>
        </div>
      </section>

      <!-- ===== 右：播报 + 好友 ===== -->
      <div class="deck__right">
        <section class="panel hud log">
          <header class="panel__head">
            <em>03</em>HARU LOG<small class="live"><i />LIVE</small>
          </header>
          <div class="log__list">
            <p v-for="(e, i) in logTail" :key="e.t + ':' + i">
              <time>{{ formatLogTime(e.t) }}</time>
              <span class="tag" :class="`is-${e.tone}`">{{ e.tag }}</span>
              <span class="txt">{{ e.text }}</span>
            </p>
            <p class="log__idle">
              <time>{{ clock }}</time
              ><span class="txt teal">待命</span><i class="cursor" />
            </p>
          </div>
        </section>

        <section class="panel hud fr">
          <header class="panel__head">
            <em>04</em>FRIENDS<small>{{ friends.length ? `${friends.length} ONLINE` : '' }}</small>
          </header>
          <ul v-if="friends.length" class="fr__list">
            <li v-for="f in friends" :key="f.puuid">
              <i
                class="dot"
                :class="
                  f.statusText === '游戏中'
                    ? 'is-warn'
                    : f.statusText === '离开'
                      ? 'is-off'
                      : 'is-ok'
                "
              />
              <span class="fr__name"
                ><StreamerModeMaskedText>{{ f.gameName }}</StreamerModeMaskedText></span
              >
              <b :class="{ gold: f.statusText === '游戏中' }">{{ f.statusText }}</b>
            </li>
          </ul>
          <p v-else class="empty">{{ lcs.isConnected ? '没有在线好友' : 'NO SIGNAL' }}</p>
        </section>
      </div>
    </div>

    <!-- ===== 底：情报 + 系统 ===== -->
    <div class="deck__bottom">
      <section class="panel hud intel">
        <header class="panel__head">
          <em>05</em>INTEL · 本版大乱斗 TOP 5<small>{{
            heroRank?.patch ? `国服 ${heroRank.patch}` : ''
          }}</small>
        </header>
        <div v-if="top.length" class="intel__grid">
          <button v-for="(c, i) in top" :key="c.id" class="card" @click="openChampion(c.id)">
            <span class="card__no">0{{ i + 1 }}</span>
            <ChampionIcon class="card__img" :champion-id="c.id" />
            <span class="card__txt">
              <b>{{ champName(c.id) }}</b>
              <small>WR {{ pct(c.winRate) }}</small>
            </span>
            <span class="card__bar"><i :style="{ width: barWidth(c.winRate) }" /></span>
          </button>
        </div>
        <p v-else class="empty">SYNCING · 读取国服榜单中…</p>
      </section>

      <section class="panel hud sys">
        <header class="panel__head">
          <em>06</em>SYSTEM<small>v{{ as.version }}</small>
        </header>
        <dl class="sys__list">
          <div>
            <dt>在线更新</dt>
            <dd :class="update.cls">{{ update.text }}</dd>
          </div>
          <div v-if="update.progress !== null" class="sys__bar">
            <i :style="{ width: `${update.progress}%` }" />
          </div>
          <div>
            <dt>大乱斗数据</dt>
            <dd class="teal">{{ heroRank?.patch ? `SYNC ${heroRank.patch}` : '…' }}</dd>
          </div>
          <div>
            <dt>语音播报</dt>
            <dd>
              <button class="mini" @click="cycleVoice">{{ voiceLabel }}</button>
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <!-- ===== 滚动数据条 ===== -->
    <footer class="ticker">
      <span class="ticker__tag">FEED</span>
      <div class="ticker__track">
        <div class="ticker__move">
          <span v-for="(t, i) in [...tickerItems, ...tickerItems]" :key="i">{{ t }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AutoSelectRenderer } from '@renderer-shared/shards/auto-select'
import { useAutoSelectStore } from '@renderer-shared/shards/auto-select/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { profileIconUri } from '@renderer-shared/shards/league-client/game-data-assets'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { buildBoardRows, lowSampleThreshold, topPicks } from '@shared/haru/aram-hero-board'
import { formatLogTime } from '@shared/haru/haru-log'
import {
  HUB_AVAILABILITY,
  type HubRecord,
  availabilityLabel,
  modeLabel,
  onlineFriends,
  quickQueues,
  summarizeRecentGames
} from '@shared/haru/hub'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import type { AvailabilityType } from '@shared/http-api-axios-helper/league-client/chat'
import { onClickOutside, useIntervalFn } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import { LCU_PHASE_TEXT, mmss } from '@main-window/components/topbar/hint-status'
import { pushLog, useHaruLog } from '@main-window/composables/haru-log'
import { voiceLevel } from '@main-window/composables/haru-prefs'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ipc = useInstance(AkariIpcRenderer)
const as = useAppCommonStore()
const appCommon = useInstance(AppCommonRenderer)
const ags = useAutoGameflowStore()
const gameflow = useInstance(AutoGameflowRenderer)
const ass = useAutoSelectStore()
const autoSelect = useInstance(AutoSelectRenderer)
const sus = useSelfUpdateStore()
const router = useRouter()
const message = useMessage()
const { entries } = useHaruLog()
const { status: tftStatus } = useTftClientStatus()

const champName = (id: number) => lcs.gameData.champions[id]?.name ?? `#${id}`
const pct = (r: number | null | undefined) =>
  typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-'
const errText = (e: unknown) => ((e as { message?: string })?.message ?? String(e)).slice(0, 80)

// ===== 时钟 =====
const nowTs = ref(Date.now())
useIntervalFn(() => (nowTs.value = Date.now()), 1000)
const clock = computed(() => formatLogTime(nowTs.value))
const clockDate = computed(() => {
  const d = new Date(nowTs.value)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
})

// ===== 身份 / 在线状态 =====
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
const toggleStreamer = () => appCommon.setStreamerMode(!as.settings.streamerMode)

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
const winRate = computed(() => (record.value.total ? record.value.wins / record.value.total : 0))
const streakText = computed(() => {
  const s = record.value.streak
  if (s >= 2) return `${s} 连胜`
  if (s <= -2) return `${-s} 连败`
  return s > 0 ? '上把赢' : s < 0 ? '上把输' : '-'
})
const goMyHistory = () => void router.replace({ name: 'player-tabs' })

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
    }
    return { tone: 'live', title: LCU_PHASE_TEXT[p] ?? p, timer, sub: queue, progress }
  }
  if (tftActive.value)
    return { tone: 'live', title: '云顶', timer: '', sub: '云顶客户端已打开', progress: 1 }
  if (p === 'None')
    return {
      tone: 'idle',
      title: '待命',
      timer: '',
      sub: '在主界面 · 选个模式开房',
      progress: 0.12
    }
  return {
    tone: 'off',
    title: '待命',
    timer: '',
    sub: '等候召唤师 · 点左上角 HARU 启动 WeGame',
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
const quick = computed(() =>
  quickQueues(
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
const createLobby = (queueId: number, label: string) =>
  guard(async () => {
    await lc.api.lobby.createQueueLobby(queueId)
    pushLog('LOBBY', `已创建房间 · ${label}`, 'ok')
  }, '创建房间失败')
const startSearch = () => guard(() => lc.api.lobby.searchMatch(), '开始匹配失败')
const cancelSearch = () => guard(() => lc.api.lobby.deleteSearchMatch(), '取消匹配失败')
const leaveLobby = () => guard(() => lc.api.lobby.deleteLobby(), '解散房间失败')

// ===== 播报 =====
const logTail = computed(() => entries.value.slice(-9))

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

// ===== 好友 =====
type FriendRow = {
  puuid: string
  gameName: string
  availability: string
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
const friends = computed(() => onlineFriends(rawFriends.value, 7))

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
const barWidth = (wr: number | null | undefined) =>
  typeof wr === 'number'
    ? `${Math.min(100, Math.max(8, ((wr - 0.45) / 0.15) * 100)).toFixed(0)}%`
    : '0%'
const openChampion = (id: number) =>
  void router.replace({ name: 'aram', query: { champion: String(id) } })

// ===== 滚动数据条 =====
const tickerItems = computed(() => {
  const out: string[] = []
  out.push(`SYS · HARU v${as.version}`)
  out.push(`LCU · ${lcs.isConnected ? 'LINK OK' : 'STANDBY'}`)
  if (record.value.total)
    out.push(`RECORD · 近 ${record.value.total} 场胜率 ${Math.round(winRate.value * 100)}%`)
  if (top.value[0])
    out.push(`INTEL · 本版第一 ${champName(top.value[0].id)} ${pct(top.value[0].winRate)}`)
  if (heroRank.value?.patch) out.push(`DATA · 大乱斗数据 ${heroRank.value.patch}`)
  if (friends.value.length) out.push(`FRIENDS · ${friends.value.length} 人在线`)
  for (const e of entries.value.slice(-4)) out.push(`${e.tag} · ${e.text}`)
  return out
})
</script>

<style scoped>
.deck {
  --c-teal: #3fd0c2;
  --c-blue: #5cc8ff;
  --c-gold: #d4af37;
  --c-gold-2: #e9cf7f;
  --c-red: #ff5d6c;
  --c-line: rgba(92, 200, 255, 0.18);
  --c-dim: rgba(205, 220, 235, 0.55);
  --mono: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  position: relative;
  height: 100%;
  overflow: hidden auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 18px 0;
  box-sizing: border-box;
  color: #dbe6f0;
  background: radial-gradient(ellipse at 50% 30%, #0b1e2c 0%, #060b12 60%, #03060a 100%);
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
.deck > *:not(.deck__bg) {
  position: relative;
  z-index: 1;
}

/* ---- 背景：透视网格 + 扫描线 ---- */
.deck__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.deck__grid {
  position: absolute;
  left: -50%;
  right: -50%;
  bottom: -10%;
  height: 60%;
  background:
    linear-gradient(rgba(63, 208, 194, 0.16) 1px, transparent 1px) 0 0 / 60px 60px,
    linear-gradient(90deg, rgba(63, 208, 194, 0.16) 1px, transparent 1px) 0 0 / 60px 60px;
  transform: perspective(400px) rotateX(62deg);
  transform-origin: 50% 0;
  mask-image: linear-gradient(to top, #000 10%, transparent 90%);
  animation: deck-grid 6s linear infinite;
}
@keyframes deck-grid {
  to {
    background-position:
      0 60px,
      0 0;
  }
}
.deck__scan {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(255, 255, 255, 0.025) 0 1px,
    transparent 1px 3px
  );
}
.deck__scan::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 120px;
  background: linear-gradient(transparent, rgba(92, 200, 255, 0.06), transparent);
  animation: deck-sweep 7s linear infinite;
}
@keyframes deck-sweep {
  from {
    top: -120px;
  }
  to {
    top: 100%;
  }
}

/* ---- HUD 角标（四角 L 形发光线） ---- */
.hud {
  position: relative;
  border: 1px solid var(--c-line);
  background: linear-gradient(180deg, rgba(12, 32, 48, 0.62), rgba(5, 12, 20, 0.72));
  backdrop-filter: blur(2px);
}
.hud::before,
.hud::after {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  pointer-events: none;
}
.hud::before {
  top: -1px;
  left: -1px;
  border-top: 2px solid var(--c-teal);
  border-left: 2px solid var(--c-teal);
  box-shadow: -2px -2px 8px -2px rgba(63, 208, 194, 0.7);
}
.hud::after {
  right: -1px;
  bottom: -1px;
  border-right: 2px solid var(--c-teal);
  border-bottom: 2px solid var(--c-teal);
  box-shadow: 2px 2px 8px -2px rgba(63, 208, 194, 0.7);
}

/* ---- 指挥条 ---- */
.bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
}
.bar__id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.bar__avatar {
  position: relative;
  flex-shrink: 0;
}
.bar__icon {
  display: block;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(212, 175, 55, 0.7);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
}
.bar__icon--empty {
  display: grid;
  place-items: center;
  color: var(--c-dim);
  background: rgba(255, 255, 255, 0.04);
}
.bar__led {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 2px solid #060b12;
  background: #555;
}
.bar__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.bar__who b {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar__who small {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--c-dim);
}
.bar__status {
  position: relative;
  margin-left: 6px;
}
.bar__title {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.bar__title small {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--c-dim);
}
.bar__title small b {
  color: var(--c-teal);
  font-weight: 400;
}
.glitch {
  position: relative;
  font-family: var(--mono);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 5px;
  color: #eaf6ff;
  text-shadow: 0 0 10px rgba(92, 200, 255, 0.6);
}
.glitch::before,
.glitch::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  overflow: hidden;
  opacity: 0.7;
}
.glitch::before {
  color: var(--c-teal);
  clip-path: inset(0 0 60% 0);
  animation: deck-glitch 5s steps(1) infinite;
}
.glitch::after {
  color: var(--c-red);
  clip-path: inset(55% 0 0 0);
  animation: deck-glitch 5s steps(1) infinite reverse;
}
@keyframes deck-glitch {
  0%,
  92%,
  100% {
    transform: none;
  }
  93% {
    transform: translate(-2px, 0);
  }
  95% {
    transform: translate(2px, 0);
  }
  97% {
    transform: translate(-1px, 0);
  }
}
.bar__toggles {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.tog {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.03);
  color: var(--c-dim);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.tog i {
  width: 7px;
  height: 7px;
  background: #4b5563;
  transform: rotate(45deg);
}
.tog.is-on {
  border-color: rgba(63, 208, 194, 0.55);
  background: rgba(63, 208, 194, 0.1);
  color: #dffbf7;
  box-shadow: inset 0 0 10px rgba(63, 208, 194, 0.15);
}
.tog.is-on i {
  background: var(--c-teal);
  box-shadow: 0 0 6px var(--c-teal);
}

.chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.04);
  color: #dbe6f0;
  font-size: 12px;
  cursor: pointer;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6b7280;
  flex-shrink: 0;
}
.is-ok .dot,
.dot.is-ok,
.bar__led.is-ok {
  background: var(--c-teal);
  box-shadow: 0 0 6px var(--c-teal);
}
.is-warn .dot,
.dot.is-warn,
.bar__led.is-warn {
  background: var(--c-gold);
  box-shadow: 0 0 6px var(--c-gold);
}
.is-bad .dot,
.dot.is-bad,
.bar__led.is-bad {
  background: var(--c-red);
}
.dot.is-dim,
.bar__led.is-dim {
  background: var(--c-blue);
}
.pop {
  position: absolute;
  z-index: 20;
  top: calc(100% + 6px);
  left: 0;
  width: 220px;
  padding: 6px;
  border: 1px solid rgba(63, 208, 194, 0.4);
  background: rgba(5, 12, 20, 0.97);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
}
.pop__title {
  padding: 6px 8px 3px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 2px;
  color: rgba(92, 200, 255, 0.7);
}
.pop__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: #dbe6f0;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.pop__item:hover,
.pop__item.is-on {
  border-left-color: var(--c-teal);
  background: rgba(63, 208, 194, 0.1);
}
.pop__msg {
  display: flex;
  gap: 4px;
  padding: 2px 4px 4px;
}
.pop__msg input {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.04);
  color: #fff;
  font-size: 12px;
  outline: 0;
}
.pop__msg input:focus {
  border-color: rgba(63, 208, 194, 0.6);
}
.pop__msg button,
.mini {
  height: 26px;
  padding: 0 10px;
  border: 1px solid rgba(212, 175, 55, 0.55);
  background: rgba(212, 175, 55, 0.12);
  color: var(--c-gold-2);
  font-size: 12px;
  cursor: pointer;
}
.mini {
  height: 22px;
}

/* ---- 主体三栏 ---- */
.deck__main {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(360px, 1.3fr) minmax(260px, 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
}
.deck__right {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.panel {
  padding: 12px 14px;
  min-width: 0;
}
.panel__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 7px;
  border-bottom: 1px solid rgba(92, 200, 255, 0.12);
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--c-blue);
}
.panel__head em {
  font-style: normal;
  padding: 0 5px;
  background: rgba(212, 175, 55, 0.15);
  color: var(--c-gold);
  letter-spacing: 1px;
}
.panel__head small {
  margin-left: auto;
  letter-spacing: 1px;
  color: var(--c-dim);
}
.live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--c-teal) !important;
}
.live i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--c-teal);
  animation: deck-blink 1.2s infinite;
}
.empty {
  margin: 10px 0;
  font-family: var(--mono);
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--c-dim);
}
.link {
  margin-top: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--c-blue);
  font-size: 12px;
  cursor: pointer;
}
.link:hover {
  color: #fff;
}
.good,
.teal {
  color: var(--c-teal);
}
.bad {
  color: var(--c-red);
}
.gold {
  color: var(--c-gold-2);
}

/* 战绩 */
.rec__top {
  display: flex;
  align-items: center;
  gap: 14px;
}
.ring {
  position: relative;
  width: 104px;
  height: 104px;
  flex-shrink: 0;
}
.ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring circle {
  fill: none;
}
.ring__bg {
  stroke: rgba(255, 255, 255, 0.06);
  stroke-width: 8;
}
.ring__ticks {
  stroke: rgba(92, 200, 255, 0.25);
  stroke-width: 14;
  stroke-dasharray: 1 7.25;
  opacity: 0.6;
}
.ring__fg {
  stroke-width: 8;
  stroke-linecap: butt;
  transition: stroke-dasharray 0.6s;
}
.ring__fg.good {
  stroke: var(--c-teal);
  filter: drop-shadow(0 0 5px rgba(63, 208, 194, 0.8));
}
.ring__fg.bad {
  stroke: var(--c-red);
  filter: drop-shadow(0 0 5px rgba(255, 93, 108, 0.7));
}
.ring__txt {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.ring__txt b {
  font-family: var(--mono);
  font-size: 28px;
  line-height: 1;
}
.ring__txt b i {
  font-style: normal;
  font-size: 13px;
}
.ring__txt small {
  margin-top: 3px;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 2px;
  color: var(--c-dim);
}
.stats {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}
.stats div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding-bottom: 6px;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.07);
}
.stats dt {
  font-size: 12px;
  color: var(--c-dim);
}
.stats dd {
  margin: 0;
  font-family: var(--mono);
  font-size: 15px;
  font-weight: 700;
}
.stats dd i {
  font-style: normal;
  font-size: 10px;
  color: var(--c-dim);
  margin: 0 3px 0 1px;
}
.rec__label {
  margin: 12px 0 6px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--c-dim);
}
.rec__tiles {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding-bottom: 3px;
  border-bottom: 2px solid;
}
.tile.w {
  border-color: var(--c-teal);
}
.tile.l {
  border-color: var(--c-red);
}
.tile__img {
  width: 100%;
  max-width: 42px;
  aspect-ratio: 1;
  height: auto;
  border-radius: 3px;
}
.tile.l .tile__img {
  filter: saturate(0.45) brightness(0.8);
}
.tile span {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--c-dim);
  white-space: nowrap;
}
.rec__main {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 8px 10px;
  border: 1px solid rgba(212, 175, 55, 0.3);
  background: linear-gradient(90deg, rgba(212, 175, 55, 0.1), transparent);
}
.rec__main-img {
  width: 34px;
  height: 34px;
  border-radius: 4px;
}
.rec__main div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.rec__main small {
  font-size: 10px;
  color: var(--c-dim);
}
.rec__main b {
  font-size: 13px;
  color: var(--c-gold-2);
}
.rec__main > span {
  margin-left: auto;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--c-dim);
}

/* 核心 */
.core {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.core__stage {
  position: relative;
  width: min(100%, 380px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.core__radar {
  position: absolute;
  inset: 18%;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    rgba(63, 208, 194, 0.35),
    transparent 70deg,
    transparent 360deg
  );
  mask-image: radial-gradient(circle, transparent 38%, #000 40%);
  animation: deck-spin 4s linear infinite;
  opacity: 0.55;
}
.is-off .core__radar {
  opacity: 0.12;
  animation-duration: 12s;
}
.core__ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.core__ring circle,
.core__ring line {
  fill: none;
}
.c-dots {
  stroke: rgba(92, 200, 255, 0.3);
  stroke-dasharray: 1 6;
}
.c-thin {
  stroke: rgba(92, 200, 255, 0.15);
  stroke-width: 6;
}
.c-progress {
  stroke: url(#hubArc);
  stroke-width: 6;
  transform: rotate(-90deg);
  transform-origin: 200px 200px;
  filter: drop-shadow(0 0 6px rgba(63, 208, 194, 0.8));
  transition: stroke-dasharray 0.8s;
}
.c-ticks {
  stroke: rgba(92, 200, 255, 0.35);
  stroke-width: 12;
  stroke-dasharray: 1.5 6.9;
}
.c-spin {
  stroke: var(--c-teal);
  stroke-width: 12;
  opacity: 0.55;
  transform-origin: 200px 200px;
  animation: deck-spin 8s linear infinite;
}
.c-gold {
  stroke: rgba(212, 175, 55, 0.5);
  stroke-width: 2;
  transform-origin: 200px 200px;
  animation: deck-spin 20s linear infinite reverse;
}
.c-inner {
  stroke: rgba(92, 200, 255, 0.2);
  fill: rgba(5, 15, 25, 0.6) !important;
}
.c-cross line {
  stroke: var(--c-blue);
  stroke-width: 2;
}
@keyframes deck-spin {
  to {
    transform: rotate(360deg);
  }
}
.core__body {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  text-align: center;
}
.core__label {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 4px;
  color: rgba(92, 200, 255, 0.75);
}
.core__text {
  font-size: 40px;
  letter-spacing: 8px;
  color: #f4f9ff;
  text-shadow:
    0 0 12px rgba(92, 200, 255, 0.6),
    0 0 30px rgba(63, 208, 194, 0.3);
}
.core__timer {
  font-family: var(--mono);
  font-size: 26px;
  color: var(--c-teal);
  text-shadow: 0 0 10px rgba(63, 208, 194, 0.7);
}
.core__sub {
  padding: 3px 10px;
  border-top: 1px solid rgba(212, 175, 55, 0.35);
  border-bottom: 1px solid rgba(212, 175, 55, 0.35);
  font-size: 12px;
  color: var(--c-gold-2);
}
.core__tag {
  position: absolute;
  top: 4px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--c-dim);
}
.core__tag.ok {
  color: var(--c-gold);
}
.core__tag--tl {
  left: 0;
}
.core__tag--tr {
  right: 0;
}
.core__actions {
  width: 100%;
  max-width: 420px;
  margin-top: 6px;
}
.act-title {
  margin-bottom: 6px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 2px;
  color: rgba(92, 200, 255, 0.7);
  text-align: center;
}
.act-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 6px;
}
.act-grid--1 {
  grid-template-columns: 1fr;
}
.act-grid--2 {
  grid-template-columns: 1fr 1fr;
}
.act {
  height: 32px;
  border: 1px solid rgba(92, 200, 255, 0.3);
  background: rgba(92, 200, 255, 0.06);
  color: #dbe6f0;
  font-size: 12px;
  cursor: pointer;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  transition: all 0.15s;
}
.act:hover:not(:disabled) {
  border-color: var(--c-teal);
  background: rgba(63, 208, 194, 0.15);
  color: #fff;
}
.act:disabled {
  opacity: 0.5;
  cursor: default;
}
.act--primary {
  border-color: rgba(63, 208, 194, 0.6);
  background: linear-gradient(90deg, rgba(63, 208, 194, 0.25), rgba(92, 200, 255, 0.12));
  color: #eafffb;
  font-weight: 700;
}
.act--warn {
  border-color: rgba(255, 93, 108, 0.5);
  background: rgba(255, 93, 108, 0.1);
}

/* 播报 */
.log {
  flex: 1;
  min-height: 0;
}
.log__list {
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.85;
}
.log__list p {
  display: flex;
  gap: 8px;
  margin: 0;
  min-width: 0;
}
.log__list time {
  flex-shrink: 0;
  color: rgba(92, 200, 255, 0.45);
}
.tag {
  flex-shrink: 0;
  min-width: 52px;
  color: #8a94a6;
}
.tag.is-ok {
  color: var(--c-teal);
}
.tag.is-warn {
  color: var(--c-gold);
}
.tag.is-bad {
  color: var(--c-red);
}
.log__list .txt {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cursor {
  width: 7px;
  height: 13px;
  margin-top: 5px;
  background: var(--c-teal);
  animation: deck-blink 1s steps(2) infinite;
}
@keyframes deck-blink {
  50% {
    opacity: 0;
  }
}

/* 好友 */
.fr__list {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.fr__list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.05);
}
.fr__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fr__list b {
  font-size: 12px;
  font-weight: 500;
  color: var(--c-teal);
}
.fr__list b.gold {
  color: var(--c-gold-2);
}

/* 底部 */
.deck__bottom {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(220px, 1fr);
  gap: 12px;
}
.intel__grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
.card {
  position: relative;
  display: grid;
  grid-template-columns: 40px 1fr;
  row-gap: 8px;
  column-gap: 8px;
  padding: 9px 10px;
  border: 1px solid rgba(92, 200, 255, 0.18);
  background: rgba(10, 28, 44, 0.55);
  color: inherit;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition: all 0.15s;
}
.card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    110deg,
    transparent 40%,
    rgba(255, 255, 255, 0.08) 50%,
    transparent 60%
  );
  transform: translateX(-100%);
  transition: transform 0.5s;
}
.card:hover {
  border-color: rgba(212, 175, 55, 0.65);
  box-shadow: 0 0 14px rgba(212, 175, 55, 0.15);
}
.card:hover::after {
  transform: translateX(100%);
}
.card__no {
  position: absolute;
  top: 4px;
  right: 8px;
  font-family: var(--mono);
  font-size: 18px;
  color: rgba(212, 175, 55, 0.35);
}
.card__img {
  width: 40px;
  height: 40px;
  border: 1px solid rgba(212, 175, 55, 0.5);
  border-radius: 4px;
}
.card__txt {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}
.card__txt b {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card__txt small {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--c-teal);
}
.card__bar {
  grid-column: 1 / -1;
  height: 3px;
  background: rgba(255, 255, 255, 0.07);
}
.card__bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--c-gold), var(--c-gold-2));
  box-shadow: 0 0 6px rgba(212, 175, 55, 0.6);
}
.sys__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}
.sys__list > div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}
.sys__list dt {
  color: var(--c-dim);
}
.sys__list dd {
  margin: 0;
  font-family: var(--mono);
}
.sys__bar {
  height: 5px;
  background: repeating-linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.07) 0 12px,
    transparent 12px 15px
  ) !important;
}
.sys__bar i {
  display: block;
  height: 100%;
  background: repeating-linear-gradient(90deg, var(--c-teal) 0 12px, transparent 12px 15px);
}

/* 滚动数据条 */
.ticker {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 28px;
  margin: 0 -18px;
  padding: 0 18px;
  border-top: 1px solid rgba(92, 200, 255, 0.15);
  background: rgba(3, 8, 14, 0.85);
  font-family: var(--mono);
  font-size: 11px;
  flex-shrink: 0;
}
.ticker__tag {
  padding: 1px 6px;
  background: var(--c-teal);
  color: #031012;
  font-weight: 700;
  letter-spacing: 2px;
}
.ticker__track {
  flex: 1;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent);
}
.ticker__move {
  display: inline-flex;
  gap: 40px;
  white-space: nowrap;
  color: var(--c-dim);
  animation: deck-ticker 40s linear infinite;
}
.ticker__move span::before {
  content: '◆ ';
  color: var(--c-gold);
}
@keyframes deck-ticker {
  to {
    transform: translateX(-50%);
  }
}

@media (max-width: 1150px) {
  .deck__main {
    grid-template-columns: 1fr 1fr;
  }
  .core {
    grid-column: 1 / -1;
    order: -1;
  }
  .core__stage {
    width: min(100%, 320px);
  }
  .bar {
    grid-template-columns: 1fr auto;
  }
  .bar__title {
    display: none;
  }
  .deck__bottom {
    grid-template-columns: 1fr;
  }
  .intel__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: reduce) {
  .deck *,
  .deck *::before,
  .deck *::after {
    animation: none !important;
  }
}
</style>
