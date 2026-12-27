<template>
  <!-- 1.6.67：指挥台 v3「海克斯沉浸式」：女英雄臻彩原画轮换铺底 + 金色金属边框 + 水晶核心 -->
  <div class="deck">
    <div class="deck__bg" aria-hidden="true">
      <div
        v-for="(u, i) in bgLayers"
        :key="i"
        class="deck__art"
        :class="{ 'is-front': bgFront === i && u }"
        :style="u ? { backgroundImage: `url(${u})` } : undefined"
      />
      <div class="deck__shade" />
    </div>

    <!-- ===== 顶部：身份 / 状态 / 开关 ===== -->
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
              {{ lcs.chat.me?.statusMessage ? `「${lcs.chat.me.statusMessage}」` : '写个签名' }} ✎
            </button>
            <div v-if="statusOpen" class="pop">
              <div class="pop__title">在线状态</div>
              <button
                v-for="a in HUB_AVAILABILITY"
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
          <div v-else class="who__hint">点左上角 HARU 启动 WeGame</div>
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
          <button class="tg" :class="{ 'is-on': as.settings.streamerMode }" @click="toggleStreamer">
            <span class="tg__t" />主播模式
          </button>
        </div>
        <div class="sysline">
          <span>{{ clockDate }} {{ clock }}</span>
          <span>v{{ as.version }}</span>
          <span :class="update.cls">{{ update.text }}</span>
          <button class="sysline__voice" @click="cycleVoice">语音 · {{ voiceLabel }}</button>
        </div>
      </div>
    </header>

    <div class="main">
      <!-- ===== 左：原画标题 + 战绩 ===== -->
      <div class="col col--left">
        <div class="title">
          <template v-if="artTitle">
            <small
              >{{ artTitle.series
              }}<template v-if="artTitle.chroma"> · {{ artTitle.chroma }}</template></small
            >
            <b>{{ artTitle.champ }}</b>
            <span>臻彩原画 · 每 30 秒轮换</span>
          </template>
          <template v-else>
            <small>HARU COMMAND</small>
            <b>指挥台</b>
          </template>
        </div>

        <section class="frame">
          <div class="frame__in">
            <header class="hd">
              战绩 · 近 {{ record.total || 20 }} 场<button class="hd__link" @click="goMyHistory">
                完整战绩 ›
              </button>
            </header>
            <template v-if="record.total">
              <div class="rec">
                <div
                  class="wr"
                  :style="{ '--p': `${(winRate * 360).toFixed(0)}deg` }"
                  :class="winRate >= 0.5 ? 'good' : 'bad'"
                >
                  <div class="wr__in">
                    <b>{{ Math.round(winRate * 100) }}<i>%</i></b>
                    <small>WIN RATE</small>
                  </div>
                </div>
                <dl class="rec__stats">
                  <div>
                    <dt>战绩</dt>
                    <dd>{{ record.wins }}<i> 胜 </i>{{ record.total - record.wins }}<i> 负</i></dd>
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
                  <div>
                    <dt>场均伤害</dt>
                    <dd>{{ shortNumber(record.avgDamage) }}</dd>
                  </div>
                </dl>
              </div>
              <div class="sub">最近 10 场</div>
              <div class="tiles">
                <div
                  v-for="g in record.games.slice(0, 10)"
                  :key="g.gameId"
                  class="tile"
                  :class="g.win ? 'w' : 'l'"
                  :title="`${champName(g.championId)} · ${modeLabel(g.mode)} · ${g.kills}/${g.deaths}/${g.assists}`"
                >
                  <ChampionIcon class="tile__img" :champion-id="g.championId" />
                </div>
              </div>
              <div v-if="record.topChampion" class="main-champ">
                <ChampionIcon class="main-champ__img" :champion-id="record.topChampion.id" />
                <span
                  >近期本命 <b>{{ champName(record.topChampion.id) }}</b></span
                >
                <em
                  >{{ record.topChampion.games }} 场 ·
                  {{ pct(record.topChampion.wins / record.topChampion.games) }}</em
                >
              </div>
            </template>
            <p v-else class="empty">
              {{
                lcs.isConnected
                  ? recordLoading
                    ? '读取中…'
                    : '最近没有对局记录'
                  : '连上客户端后显示'
              }}
            </p>
          </div>
        </section>
      </div>

      <!-- ===== 中：水晶核心 ===== -->
      <div class="col col--core">
        <div class="core" :class="`is-${status.tone}`">
          <svg class="core__svg" viewBox="0 0 400 400" aria-hidden="true">
            <defs>
              <linearGradient id="hxGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#f0e6d2" />
                <stop offset="0.35" stop-color="#c8aa6e" />
                <stop offset="0.6" stop-color="#785a28" />
                <stop offset="1" stop-color="#c8aa6e" />
              </linearGradient>
              <radialGradient id="hxGem" cx="50%" cy="45%" r="55%">
                <stop offset="0" stop-color="#cdfafa" stop-opacity="0.45" />
                <stop offset="0.35" stop-color="#0ac8b9" stop-opacity="0.22" />
                <stop offset="0.8" stop-color="#003c50" stop-opacity="0.9" />
                <stop offset="1" stop-color="#010a13" stop-opacity="0.95" />
              </radialGradient>
            </defs>
            <circle cx="200" cy="200" r="186" class="r-ticks" />
            <circle cx="200" cy="200" r="172" class="r-track" />
            <circle
              cx="200"
              cy="200"
              r="172"
              class="r-prog"
              :stroke-dasharray="`${(status.progress * 1080.7).toFixed(1)} 1080.7`"
            />
            <circle cx="200" cy="200" r="158" class="r-gold" />
            <circle cx="200" cy="200" r="150" class="r-gold-thin" />
            <circle cx="200" cy="200" r="120" class="r-gem" />
            <circle cx="200" cy="200" r="120" class="r-gem-edge" />
            <polygon points="200,118 262,154 262,246 200,282 138,246 138,154" class="r-hex" />
            <g class="r-dia">
              <rect x="193" y="35" width="14" height="14" transform="rotate(45 200 42)" />
              <rect x="193" y="351" width="14" height="14" transform="rotate(45 200 358)" />
              <rect x="35" y="193" width="14" height="14" transform="rotate(45 42 200)" />
              <rect x="351" y="193" width="14" height="14" transform="rotate(45 358 200)" />
            </g>
          </svg>
          <div class="core__shine" />
          <div class="core__txt">
            <small>{{ status.label }}</small>
            <b :class="{ 'is-timer': !!status.timer }">{{ status.timer || status.title }}</b>
            <span v-if="status.sub">{{ status.sub }}</span>
          </div>
        </div>
        <div class="core__act">
          <button v-if="phase === 'Lobby'" class="hx hx--big" :disabled="busy" @click="startSearch">
            开始匹配
          </button>
          <button v-if="phase === 'Lobby'" class="hx" :disabled="busy" @click="leaveLobby">
            解散房间
          </button>
          <button
            v-else-if="phase === 'Matchmaking'"
            class="hx hx--big hx--red"
            :disabled="busy"
            @click="cancelSearch"
          >
            取消匹配
          </button>
          <button
            v-else-if="phase === 'ChampSelect' && myChamp"
            class="hx hx--big"
            @click="openChampion(myChamp)"
          >
            {{ champName(myChamp) }} 出装
          </button>
          <button
            v-else-if="['GameStart', 'InProgress', 'Reconnect', 'ChampSelect'].includes(phase)"
            class="hx hx--big"
            @click="router.replace({ name: 'ongoing-game' })"
          >
            查看当前对局
          </button>
          <button v-else-if="tftActive" class="hx hx--big" @click="router.replace({ name: 'tft' })">
            打开云顶阵容
          </button>
        </div>
      </div>

      <!-- ===== 右：播报 + 好友 ===== -->
      <div class="col col--right">
        <section class="frame frame--grow">
          <div class="frame__in">
            <header class="hd">
              HARU 播报<span class="hd__live"><i />LIVE</span>
            </header>
            <div class="log">
              <p v-for="(e, i) in logTail" :key="e.t + ':' + i">
                <time>{{ formatLogTime(e.t) }}</time>
                <span class="log__tag" :class="`is-${e.tone}`">{{
                  TAG_LABEL[e.tag] ?? e.tag
                }}</span>
                <span class="log__txt">{{ e.text }}</span>
              </p>
              <p>
                <time>{{ clock }}</time
                ><span class="log__tag is-ok">待命</span><i class="cursor" />
              </p>
            </div>
          </div>
        </section>
        <section class="frame">
          <div class="frame__in">
            <header class="hd">好友 · {{ friends.length }} 在线</header>
            <ul v-if="friends.length" class="fr">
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
                <LcuImage v-if="f.icon" :src="profileIconUri(f.icon)" class="fr__icon" />
                <span class="fr__name"
                  ><StreamerModeMaskedText>{{ f.gameName }}</StreamerModeMaskedText></span
                >
                <b :class="{ gold: f.statusText === '游戏中', dim: f.statusText === '离开' }">{{
                  f.statusText
                }}</b>
              </li>
            </ul>
            <p v-else class="empty">{{ lcs.isConnected ? '没有在线好友' : '—' }}</p>
          </div>
        </section>
      </div>
    </div>

    <!-- ===== 底部：快速开房 + 本版前三 ===== -->
    <div class="bottom">
      <section>
        <header class="hd hd--bare">
          快速开房<small v-if="lcs.isConnected && phase !== 'None'">在主界面时可用</small>
        </header>
        <div class="quick">
          <button
            v-for="(q, i) in quick"
            :key="q.key"
            class="hx"
            :class="{ 'hx--gold': i === 0 }"
            :disabled="busy || phase !== 'None'"
            @click="createLobby(q.queueId, q.label)"
          >
            {{ q.label }}
          </button>
          <p v-if="!quick.length" class="empty">
            {{ lcs.isConnected ? '读取队列中…' : '连上客户端后可用' }}
          </p>
        </div>
      </section>
      <section>
        <header class="hd hd--bare">
          本版大乱斗 TOP 3<small>{{ heroRank?.patch ? `国服 ${heroRank.patch}` : '' }}</small>
        </header>
        <div class="intel">
          <button v-for="(c, i) in top" :key="c.id" class="card" @click="openChampion(c.id)">
            <LcuImage :src="splashUrl(c.id)" class="card__img" />
            <em>0{{ i + 1 }}</em>
            <div class="card__txt">
              <b>{{ champName(c.id) }}</b>
              <span>胜率 {{ pct(c.winRate) }}</span>
            </div>
            <i class="card__bar" :style="{ width: barWidth(c.winRate) }" />
          </button>
          <p v-if="!top.length" class="empty">读取国服榜单中…</p>
        </div>
      </section>
    </div>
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
import { HARU_LOG_TAG_LABEL as TAG_LABEL, formatLogTime } from '@shared/haru/haru-log'
import {
  HUB_AVAILABILITY,
  type HubRecord,
  availabilityLabel,
  modeLabel,
  onlineFriends,
  quickQueues,
  shortNumber,
  summarizeRecentGames
} from '@shared/haru/hub'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import { type PrestigeArt, shuffleArts } from '@shared/haru/prestige-arts'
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
const logTail = computed(() => entries.value.slice(-6))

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
  return topPicks(rows, lowSampleThreshold(rows.map((r) => r.pickRate)), 3)
})
const barWidth = (wr: number | null | undefined) =>
  typeof wr === 'number'
    ? `${Math.min(100, Math.max(8, ((wr - 0.45) / 0.15) * 100)).toFixed(0)}%`
    : '0%'
const openChampion = (id: number) =>
  void router.replace({ name: 'aram', query: { champion: String(id) } })

// ===== 1.6.67：背景臻彩轮换（只用女英雄臻彩，官方臻彩藏品原画） =====
const arts = shallowRef<PrestigeArt[]>([])
const bgLayers = ref<[string, string]>(['', ''])
const bgFront = ref(0)
const artIdx = ref(-1)
const currentArt = shallowRef<PrestigeArt | null>(null)
void ipc
  .call<PrestigeArt[]>(TENCENT_DATA_NAMESPACE, 'getPrestigeArts')
  .then((list) => {
    if (list?.length) {
      arts.value = shuffleArts(list)
      void nextArt()
    }
  })
  .catch(() => {})
const preload = (url: string) =>
  new Promise<boolean>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 600)
    img.onerror = () => resolve(false)
    img.src = url
  })
const nextArt = async () => {
  const list = arts.value
  if (!list.length) return
  // 最多试 5 张（个别老臻彩没有横版原画）
  for (let k = 0; k < 5; k++) {
    artIdx.value = (artIdx.value + 1) % list.length
    const art = list[artIdx.value]
    if (await preload(art.url)) {
      const back = bgFront.value === 0 ? 1 : 0
      const layers = [...bgLayers.value] as [string, string]
      layers[back] = art.url
      bgLayers.value = layers
      bgFront.value = back
      currentArt.value = art
      return
    }
  }
}
useIntervalFn(() => void nextArt(), 30_000)
const artTitle = computed(() => {
  const a = currentArt.value
  if (!a) return null
  const parts = a.name.split(/\s+/).filter(Boolean)
  const champ = lcs.gameData.champions[a.heroId]?.name ?? parts[1] ?? ''
  const series = parts[0] ?? ''
  const chroma = parts.slice(2).join(' ')
  return { champ, series, chroma, heroId: a.heroId }
})
const splashUrl = (id: number) => `/lol-game-data/assets/v1/champion-splashes/${id}/${id}000.jpg`
</script>
<style scoped>
.deck {
  --gold-1: #f0e6d2;
  --gold-2: #c8aa6e;
  --gold-3: #785a28;
  --gold-4: #463714;
  --hex: #0ac8b9;
  --hex-l: #cdfafa;
  --hex-d: #005a82;
  --red: #e84057;
  --grey: #a09b8c;
  --grey-d: #5b5a56;
  --ink: #010a13;
  --serif: 'Source Han Serif SC', 'Noto Serif CJK SC', 'SimSun', serif;
  --mono: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  position: relative;
  height: 100%;
  overflow: hidden auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px 26px 20px;
  box-sizing: border-box;
  color: var(--gold-1);
  background: var(--ink);
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
.deck > *:not(.deck__bg) {
  position: relative;
  z-index: 1;
}

/* ---- 背景：臻彩原画交叉淡入 + 暗角 ---- */
.deck__bg {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.deck__art {
  position: absolute;
  inset: -2%;
  background: center 22% / cover no-repeat;
  opacity: 0;
  transform: scale(1.04);
  transition:
    opacity 1.6s ease,
    transform 30s linear;
}
.deck__art.is-front {
  opacity: 1;
  transform: scale(1.1);
}
.deck__shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      90deg,
      rgba(1, 10, 19, 0.95) 0%,
      rgba(1, 10, 19, 0.72) 30%,
      rgba(1, 10, 19, 0.12) 58%,
      rgba(1, 10, 19, 0.6) 100%
    ),
    linear-gradient(0deg, rgba(1, 10, 19, 0.97) 0%, rgba(1, 10, 19, 0.35) 34%, transparent 60%),
    radial-gradient(ellipse at 50% 120%, rgba(10, 200, 185, 0.12), transparent 60%);
}

/* ---- 通用 ---- */
.gold {
  color: var(--gold-2);
}
.bad {
  color: var(--red);
}
.good,
.teal {
  color: var(--hex);
}
.dim {
  color: var(--grey-d) !important;
}
.empty {
  margin: 10px 0;
  font-size: 12px;
  color: var(--grey);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--grey-d);
}
.dot.is-ok,
.is-ok > .dot {
  background: var(--hex);
  box-shadow: 0 0 6px var(--hex);
}
.dot.is-warn,
.is-warn > .dot {
  background: var(--gold-2);
  box-shadow: 0 0 6px var(--gold-2);
}
.dot.is-bad,
.is-bad > .dot {
  background: var(--red);
}
.dot.is-dim {
  background: #4aa3df;
}

/* 金属边框面板 */
.frame {
  position: relative;
  padding: 2px;
  background: linear-gradient(
    180deg,
    var(--gold-2),
    var(--gold-3) 40%,
    var(--gold-4) 62%,
    var(--gold-2)
  );
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.65);
  min-width: 0;
}
.frame__in {
  position: relative;
  height: 100%;
  padding: 0 16px 14px;
  background: linear-gradient(180deg, rgba(9, 20, 28, 0.9), rgba(1, 10, 19, 0.93));
  box-shadow:
    inset 0 0 0 1px rgba(0, 0, 0, 0.85),
    inset 0 0 30px rgba(0, 0, 0, 0.55);
  box-sizing: border-box;
}
.frame__in::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.06), transparent 32%);
}
.frame--grow {
  flex: 1;
  min-height: 0;
}
.hd {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 -16px 12px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(200, 170, 110, 0.25);
  font-size: 12px;
  letter-spacing: 3px;
  color: var(--gold-2);
}
.hd::before {
  content: '';
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  border: 1px solid var(--gold-2);
  background: var(--hex);
  box-shadow: 0 0 8px var(--hex);
}
.hd small {
  margin-left: auto;
  letter-spacing: 1px;
  color: var(--grey);
}
.hd--bare {
  margin: 0 0 12px;
  padding: 0 0 8px;
}
.hd__link {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--grey);
  font-size: 12px;
  letter-spacing: 1px;
  cursor: pointer;
}
.hd__link:hover {
  color: var(--gold-1);
}
.hd__live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--hex);
}
.hd__live i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--hex);
  animation: deck-blink 1.4s infinite;
}

/* 海克斯按钮 */
.hx {
  height: 40px;
  padding: 0 18px;
  border: 2px solid transparent;
  border-image: linear-gradient(180deg, var(--hex), var(--hex-d)) 1;
  background: linear-gradient(180deg, #1e2328, #0f1519);
  color: var(--hex-l);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
  cursor: pointer;
  box-shadow:
    inset 0 0 12px rgba(10, 200, 185, 0.18),
    0 0 10px rgba(10, 200, 185, 0.12);
  transition:
    box-shadow 0.2s,
    color 0.2s,
    background 0.2s;
}
.hx:hover:not(:disabled) {
  color: #fff;
  background: linear-gradient(180deg, #213238, #0f1e22);
  box-shadow:
    inset 0 0 18px rgba(10, 200, 185, 0.35),
    0 0 18px rgba(10, 200, 185, 0.35);
}
.hx:disabled {
  filter: grayscale(0.8);
  opacity: 0.45;
  cursor: default;
}
.hx--gold {
  border-image: linear-gradient(180deg, var(--gold-1), var(--gold-2) 40%, var(--gold-3)) 1;
  color: var(--gold-1);
  box-shadow:
    inset 0 0 14px rgba(200, 170, 110, 0.25),
    0 0 14px rgba(200, 170, 110, 0.18);
}
.hx--gold:hover:not(:disabled) {
  box-shadow:
    inset 0 0 20px rgba(200, 170, 110, 0.4),
    0 0 20px rgba(200, 170, 110, 0.35);
}
.hx--big {
  height: 52px;
  padding: 0 40px;
  font-size: 17px;
  letter-spacing: 5px;
  background: linear-gradient(180deg, #1e3a3f, #0a1d22);
  text-shadow: 0 0 10px var(--hex);
}
.hx--red {
  border-image: linear-gradient(180deg, var(--red), #5a0f1a) 1;
  background: linear-gradient(180deg, #3a1418, #1a0a0c);
  color: #ffd6d6;
  text-shadow: 0 0 10px var(--red);
  box-shadow: inset 0 0 14px rgba(232, 64, 87, 0.25);
}

/* ---- 顶部 ---- */
.top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
}
.who {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.who__avatar {
  position: relative;
  flex-shrink: 0;
  width: 60px;
  height: 60px;
  padding: 3px;
  border-radius: 50%;
  background: conic-gradient(
    var(--gold-1),
    var(--gold-3),
    var(--gold-2),
    var(--gold-4),
    var(--gold-1)
  );
  box-shadow: 0 4px 12px #000;
}
.who__icon {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.who__icon--empty {
  background: #1e2328;
}
.who__lv {
  position: absolute;
  left: 50%;
  bottom: -8px;
  transform: translateX(-50%);
  padding: 0 6px;
  border: 1px solid var(--gold-3);
  background: var(--ink);
  font-family: var(--mono);
  font-size: 11px;
}
.who__body {
  min-width: 0;
}
.who__name {
  font-family: var(--serif);
  font-size: 21px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.who__name small {
  margin-left: 6px;
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 400;
  color: var(--gold-2);
}
.who__hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--grey);
}
.who__status {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.avail {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  padding: 0 10px;
  border: 1px solid rgba(10, 200, 185, 0.7);
  background: rgba(10, 200, 185, 0.08);
  color: var(--hex-l);
  font-size: 12px;
  cursor: pointer;
}
.avail.is-warn {
  border-color: rgba(200, 170, 110, 0.7);
  background: rgba(200, 170, 110, 0.08);
  color: var(--gold-1);
}
.avail.is-bad {
  border-color: rgba(232, 64, 87, 0.7);
  background: rgba(232, 64, 87, 0.08);
  color: #ffd6d6;
}
.avail.is-off,
.avail.is-dim {
  border-color: rgba(160, 155, 140, 0.5);
  background: rgba(160, 155, 140, 0.06);
  color: var(--grey);
}
.sig {
  max-width: 260px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--grey);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.sig:hover {
  color: var(--gold-1);
}
.pop {
  position: absolute;
  z-index: 30;
  top: calc(100% + 8px);
  left: 0;
  width: 230px;
  padding: 6px;
  border: 1px solid var(--gold-3);
  background: rgba(1, 10, 19, 0.98);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.7);
}
.pop__title {
  padding: 6px 8px 3px;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--gold-2);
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
  color: var(--gold-1);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.pop__item:hover,
.pop__item.is-on {
  border-left-color: var(--hex);
  background: rgba(10, 200, 185, 0.1);
}
.pop__msg {
  display: flex;
  gap: 4px;
  padding: 2px 4px 4px;
}
.pop__msg input {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--gold-4);
  background: #0a141c;
  color: var(--gold-1);
  font-size: 12px;
  outline: 0;
}
.pop__msg input:focus {
  border-color: var(--hex);
}
.pop__msg button {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--gold-2);
  background: rgba(200, 170, 110, 0.12);
  color: var(--gold-1);
  font-size: 12px;
  cursor: pointer;
}
.top__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.toggles {
  display: flex;
  gap: 18px;
}
.tg {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--grey);
  font-size: 12px;
  cursor: pointer;
}
.tg__t {
  position: relative;
  width: 38px;
  height: 20px;
  border: 1px solid var(--gold-3);
  border-radius: 10px;
  background: linear-gradient(180deg, var(--ink), #1e2328);
  box-shadow: inset 0 2px 4px #000;
  transition: all 0.2s;
}
.tg__t::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, var(--gold-1), var(--gold-3));
  transition: all 0.2s;
}
.tg.is-on {
  color: var(--gold-1);
}
.tg.is-on .tg__t {
  border-color: var(--hex);
  background: linear-gradient(180deg, #005a5a, #0a3a3f);
}
.tg.is-on .tg__t::after {
  left: 20px;
  background: radial-gradient(circle at 40% 35%, var(--hex-l), var(--hex));
  box-shadow: 0 0 8px var(--hex);
}
.sysline {
  display: flex;
  align-items: center;
  gap: 12px;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--grey);
  text-shadow: 0 1px 3px #000;
}
.sysline__voice {
  padding: 1px 8px;
  border: 1px solid var(--gold-4);
  background: rgba(1, 10, 19, 0.6);
  color: var(--gold-2);
  font-size: 11px;
  cursor: pointer;
}

/* ---- 主体 ---- */
.main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(330px, 400px) minmax(300px, 1fr) minmax(300px, 372px);
  gap: 22px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.col--core {
  align-items: center;
  justify-content: center;
}

.title {
  display: flex;
  flex-direction: column;
  min-height: 132px;
  justify-content: flex-end;
}
.title small {
  font-size: 12px;
  letter-spacing: 4px;
  color: var(--gold-2);
  text-shadow: 0 2px 6px #000;
}
.title b {
  font-family: var(--serif);
  font-size: 60px;
  font-weight: 900;
  line-height: 1.08;
  letter-spacing: 4px;
  color: var(--gold-1);
  text-shadow: 0 4px 18px rgba(0, 0, 0, 0.85);
}
.title span {
  font-size: 12px;
  letter-spacing: 3px;
  color: var(--grey);
}

/* 战绩 */
.rec {
  display: flex;
  align-items: center;
  gap: 18px;
}
.wr {
  --p: 0deg;
  position: relative;
  flex-shrink: 0;
  width: 108px;
  height: 108px;
  border-radius: 50%;
  background: conic-gradient(var(--hex) 0 var(--p), #1e2328 var(--p));
  box-shadow: 0 0 18px rgba(10, 200, 185, 0.22);
}
.wr.bad {
  background: conic-gradient(var(--red) 0 var(--p), #1e2328 var(--p));
  box-shadow: 0 0 18px rgba(232, 64, 87, 0.2);
}
.wr__in {
  position: absolute;
  inset: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 35%, #0a2a30, var(--ink));
  box-shadow: inset 0 0 0 2px var(--gold-3);
}
.wr__in b {
  font-family: var(--serif);
  font-size: 30px;
  color: var(--hex-l);
  text-shadow: 0 0 10px var(--hex);
}
.wr.bad .wr__in b {
  color: #ffd6d6;
  text-shadow: 0 0 10px var(--red);
}
.wr__in b i {
  font-style: normal;
  font-size: 14px;
}
.wr__in small {
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 2px;
  color: var(--grey);
}
.rec__stats {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 8px;
  margin: 0;
}
.rec__stats dt {
  font-size: 11px;
  color: var(--grey);
}
.rec__stats dd {
  margin: 2px 0 0;
  font-family: var(--serif);
  font-size: 21px;
  white-space: nowrap;
}
.rec__stats dd i {
  font-style: normal;
  font-size: 12px;
  color: var(--gold-2);
}
.sub {
  margin: 14px 0 6px;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--gold-2);
}
.tiles {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 5px;
}
.tile {
  position: relative;
  border: 1px solid var(--gold-3);
}
.tile__img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
}
.tile.l .tile__img {
  filter: grayscale(0.85) brightness(0.55);
}
.tile::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -4px;
  height: 2px;
}
.tile.w::after {
  background: var(--hex);
  box-shadow: 0 0 6px var(--hex);
}
.tile.l::after {
  background: var(--red);
}
.main-champ {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  padding: 7px 10px;
  border: 1px solid var(--gold-4);
  background: linear-gradient(90deg, rgba(200, 170, 110, 0.12), transparent);
  font-size: 12px;
  color: var(--grey);
}
.main-champ__img {
  width: 28px;
  height: 28px;
  border: 1px solid var(--gold-3);
}
.main-champ b {
  margin-left: 4px;
  color: var(--gold-1);
}
.main-champ em {
  margin-left: auto;
  font-style: normal;
  font-family: var(--mono);
}

/* 水晶核心 */
.core {
  position: relative;
  width: min(100%, 360px);
  aspect-ratio: 1;
}
.core__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.core__svg circle,
.core__svg polygon {
  fill: none;
}
.r-ticks {
  stroke: rgba(240, 230, 210, 0.5);
  stroke-width: 7;
  stroke-dasharray: 1.5 14.1;
}
.r-track {
  stroke: rgba(10, 200, 185, 0.12);
  stroke-width: 5;
}
.r-prog {
  stroke: var(--hex);
  stroke-width: 5;
  transform: rotate(-90deg);
  transform-origin: 200px 200px;
  filter: drop-shadow(0 0 6px var(--hex));
  transition: stroke-dasharray 0.8s;
}
.r-gold {
  stroke: url(#hxGold);
  stroke-width: 14;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.8));
}
.r-gold-thin {
  stroke: rgba(70, 55, 20, 0.9);
  stroke-width: 2;
}
.r-gem {
  fill: url(#hxGem) !important;
  filter: drop-shadow(0 0 30px rgba(10, 200, 185, 0.35));
}
.r-gem-edge {
  stroke: rgba(200, 170, 110, 0.55);
  stroke-width: 1.5;
}
.r-hex {
  stroke: rgba(205, 250, 250, 0.22);
  stroke-width: 1.5;
  fill: rgba(10, 200, 185, 0.05) !important;
  transform-origin: 200px 200px;
  animation: deck-spin 40s linear infinite;
}
.r-dia rect {
  fill: url(#hxGold);
  filter: drop-shadow(0 0 5px rgba(240, 230, 210, 0.6));
}
.is-off .r-gem {
  filter: none;
  opacity: 0.7;
}
.core__shine {
  position: absolute;
  inset: 20%;
  border-radius: 50%;
  background: linear-gradient(150deg, rgba(255, 255, 255, 0.18), transparent 38%);
  pointer-events: none;
}
.core__txt {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  text-align: center;
}
.core__txt small {
  font-size: 11px;
  letter-spacing: 4px;
  color: var(--grey);
}
.core__txt b {
  font-family: var(--serif);
  font-size: 40px;
  font-weight: 900;
  letter-spacing: 6px;
  color: var(--gold-1);
  text-shadow: 0 0 18px rgba(10, 200, 185, 0.65);
}
.core__txt b.is-timer {
  font-size: 46px;
}
.core__txt span {
  max-width: 200px;
  font-size: 12px;
  color: var(--hex-l);
}
.core__act {
  display: flex;
  gap: 10px;
  min-height: 52px;
}

/* 播报 */
.log {
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 2;
}
.log p {
  display: flex;
  gap: 10px;
  margin: 0;
  min-width: 0;
}
.log time {
  flex-shrink: 0;
  color: var(--grey-d);
}
.log__tag {
  flex-shrink: 0;
  color: var(--grey);
}
.log__tag.is-ok {
  color: var(--hex);
}
.log__tag.is-warn {
  color: var(--gold-2);
}
.log__tag.is-bad {
  color: var(--red);
}
.log__txt {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cursor {
  width: 7px;
  height: 13px;
  margin-top: 7px;
  background: var(--hex);
  box-shadow: 0 0 6px var(--hex);
  animation: deck-blink 1s steps(2) infinite;
}

/* 好友 */
.fr {
  margin: 0;
  padding: 0;
  list-style: none;
}
.fr li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(200, 170, 110, 0.12);
  font-size: 13px;
}
.fr li:last-child {
  border-bottom: 0;
}
.fr__icon {
  width: 24px;
  height: 24px;
  border: 1px solid var(--gold-3);
}
.fr__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fr b {
  font-size: 12px;
  font-weight: 400;
  color: var(--hex);
}
.fr b.gold {
  color: var(--gold-2);
}

/* ---- 底部 ---- */
.bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 22px;
}
.quick {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.intel {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.card {
  position: relative;
  height: 96px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--gold-4);
  background: #0a141c;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.card:hover {
  border-color: var(--gold-2);
  box-shadow: 0 0 16px rgba(200, 170, 110, 0.25);
}
.card__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 22%;
  filter: brightness(0.72);
  transition: transform 0.6s;
}
.card:hover .card__img {
  transform: scale(1.06);
}
.card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(1, 10, 19, 0.95), transparent 70%);
}
.card em {
  position: absolute;
  z-index: 1;
  top: 2px;
  right: 8px;
  font-style: normal;
  font-family: var(--serif);
  font-size: 26px;
  color: rgba(240, 230, 210, 0.78);
  text-shadow: 0 2px 4px #000;
}
.card__txt {
  position: absolute;
  z-index: 1;
  left: 10px;
  bottom: 9px;
  display: flex;
  flex-direction: column;
}
.card__txt b {
  font-size: 15px;
}
.card__txt span {
  font-size: 12px;
  color: var(--hex);
}
.card__bar {
  position: absolute;
  z-index: 1;
  left: 0;
  bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, var(--gold-3), var(--gold-1));
}

@keyframes deck-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes deck-blink {
  50% {
    opacity: 0;
  }
}

@media (max-width: 1180px) {
  .main {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .col--core {
    grid-column: 1 / -1;
    order: -1;
  }
  .core {
    width: min(100%, 300px);
  }
  .title {
    min-height: 0;
  }
  .title b {
    font-size: 40px;
  }
  .bottom {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .deck *,
  .deck *::before,
  .deck *::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>
