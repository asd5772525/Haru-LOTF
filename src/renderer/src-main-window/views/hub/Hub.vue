<template>
  <!-- 1.6.68：指挥台 v4「海克斯沉浸式 · 对称版」：
       背景 = 选中英雄的已拥有皮肤原画（没连接时女英雄臻彩轮换）；左右对称：
       左 = 英雄名牌 / 战绩 / 我的皮肤 / 快速开始；右 = TOP 5 名牌 / 播报 / 好友；中间水晶玫瑰 -->
  <div class="deck" :style="{ '--plate': `url(${nameplateUrl})`, '--spine': `url(${spineUrl})` }">
    <div class="deck__bg" aria-hidden="true">
      <div
        v-for="(u, i) in bgLayers"
        :key="i"
        class="deck__art"
        :class="{ 'is-front': bgFront === i && u }"
        :style="u ? { backgroundImage: `url(${u})` } : undefined"
      />
      <div class="deck__shade" />
      <i class="deck__spine is-l" />
      <i class="deck__spine is-r" />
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

    <div class="body">
      <!-- ===== 左 ===== -->
      <div class="col">
        <div class="plate">
          <template v-if="artTitle">
            <b class="plate__name">{{ artTitle.champ }}</b>
            <small class="plate__sub"
              >{{ artTitle.series
              }}<template v-if="artTitle.chroma"> · {{ artTitle.chroma }}</template></small
            >
          </template>
          <b v-else class="plate__name">指挥台</b>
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
                  :class="winRate >= 0.5 ? 'good' : 'bad'"
                  :style="{ '--p': `${(winRate * 360).toFixed(0)}deg` }"
                >
                  <div class="wr__in">
                    <b>{{ Math.round(winRate * 100) }}<i>%</i></b
                    ><small>WIN RATE</small>
                  </div>
                </div>
                <dl class="rec__stats">
                  <div>
                    <dt>战绩</dt>
                    <dd>{{ record.wins }}<i>胜</i>{{ record.total - record.wins }}<i>负</i></dd>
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

        <section class="glass">
          <header class="hd">
            <template v-if="mySkins.list.length"
              >我的皮肤 · {{ champName(skinChamp)
              }}<small>已拥有 {{ mySkins.total }}</small></template
            >
            <template v-else
              >臻彩原画<small>{{
                lcs.isConnected ? '暂无皮肤数据' : '未连接 · 随机轮换'
              }}</small></template
            >
          </header>
          <div class="skins">
            <template v-if="mySkins.list.length">
              <button
                v-for="s in mySkins.list"
                :key="s.id"
                class="sk"
                :class="{ 'is-on': shownSkin?.id === s.id }"
                :title="s.name"
                @click="pickedSkin = s.id"
              >
                <LcuImage :src="s.loadScreenPath || s.tilePath" class="sk__img" />
                <em v-if="s.id === equippedSkin" class="sk__tag">使用中</em>
                <span class="sk__name">{{
                  s.isBase ? '经典' : s.name.replace(champName(skinChamp), '').trim() || s.name
                }}</span>
              </button>
            </template>
            <template v-else>
              <div v-for="a in prestigeCards" :key="a.url" class="sk" :title="a.name">
                <img :src="a.url" class="sk__img sk__img--wide" alt="" />
                <span class="sk__name">{{ a.name.split(/\s+/).slice(-1)[0] }}</span>
              </div>
            </template>
          </div>
        </section>

        <section class="qs">
          <div class="qs__modes">
            <button
              v-for="m in modes"
              :key="m.key"
              class="md"
              :class="{ 'is-on': currentMode?.key === m.key }"
              :disabled="phase !== 'None'"
              :title="m.label"
              @click="pickedMode = m.key"
            >
              <img :src="regionIcon(m.region)" class="md__icon" alt="" />
              <span class="md__txt">{{ m.short }}</span>
            </button>
          </div>
          <button
            class="play"
            :class="{ 'is-cancel': phase === 'Matchmaking' }"
            :disabled="playAction.disabled"
            @click="onPlay"
          >
            <span class="play__in">
              <b>{{ playAction.text }}</b>
              <small>{{ playAction.sub }}</small>
            </span>
          </button>
        </section>
      </div>

      <!-- ===== 中：水晶玫瑰 ===== -->
      <div class="mid">
        <div
          class="rose"
          :class="`is-${status.tone}`"
          :style="{ backgroundImage: `url(${roseUrl})` }"
        >
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="94" class="rose__trk" />
            <circle
              cx="100"
              cy="100"
              r="94"
              class="rose__prg"
              :stroke-dasharray="`${(status.progress * 590.6).toFixed(1)} 590.6`"
            />
          </svg>
        </div>
        <div class="mm">
          <small>{{ status.label }}</small>
          <b :class="{ 'is-timer': !!status.timer }">{{ status.timer || status.title }}</b>
          <span v-if="status.sub">{{ status.sub }}</span>
        </div>
        <div class="mm__act">
          <button
            v-if="phase === 'Matchmaking'"
            class="ghost is-red"
            :disabled="busy"
            @click="cancelSearch"
          >
            取消匹配
          </button>
          <button
            v-else-if="phase === 'ChampSelect' && myChamp"
            class="ghost"
            @click="openChampion(myChamp)"
          >
            {{ champName(myChamp) }} 出装
          </button>
          <button
            v-else-if="['GameStart', 'InProgress', 'Reconnect', 'ChampSelect'].includes(phase)"
            class="ghost"
            @click="router.replace({ name: 'ongoing-game' })"
          >
            查看当前对局
          </button>
          <button v-else-if="tftActive" class="ghost" @click="router.replace({ name: 'tft' })">
            打开云顶阵容
          </button>
        </div>
      </div>

      <!-- ===== 右 ===== -->
      <div class="col">
        <div
          class="plate plate--top5"
          :title="heroRank?.patch ? `国服大乱斗 · ${heroRank.patch}` : '国服大乱斗'"
        >
          <div v-if="top.length" class="t5">
            <button
              v-for="(c, i) in top"
              :key="c.id"
              class="t5__c"
              :title="`${champName(c.id)} · 胜率 ${pct(c.winRate)}`"
              @click="openChampion(c.id)"
            >
              <ChampionIcon class="t5__img" :champion-id="c.id" />
              <b class="t5__n"
                ><span>{{ i + 1 }}</span></b
              >
            </button>
          </div>
          <small v-else class="plate__sub">读取国服榜单中…</small>
        </div>

        <section class="glass glass--fill">
          <header class="hd">
            HARU 播报<span class="hd__live"><i />LIVE</span>
          </header>
          <div class="log">
            <p v-for="(e, i) in logTail" :key="e.t + ':' + i">
              <time>{{ formatLogTime(e.t) }}</time>
              <span class="log__tag" :class="`is-${e.tone}`">{{ TAG_LABEL[e.tag] ?? e.tag }}</span>
              <span class="log__txt">{{ e.text }}</span>
            </p>
            <p>
              <time>{{ clock }}</time
              ><span class="log__tag is-ok">待命</span><i class="cursor" />
            </p>
          </div>
        </section>

        <section class="glass">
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
        </section>
      </div>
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
  QUICK_CUSTOM,
  pickOwnedSkins,
  quickQueues,
  shortNumber,
  summarizeRecentGames
} from '@shared/haru/hub'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import { type PrestigeArt, shuffleArts } from '@shared/haru/prestige-arts'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import type { AvailabilityType } from '@shared/http-api-axios-helper/league-client/chat'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import { onClickOutside, useIntervalFn } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import rgBandle from '@main-window/assets/hub/region-bandlecity.webp'
import rgDemacia from '@main-window/assets/hub/region-demacia.webp'
import rgFreljord from '@main-window/assets/hub/region-freljord.webp'
import rgIonia from '@main-window/assets/hub/region-ionia.webp'
import rgNoxus from '@main-window/assets/hub/region-noxus.webp'
import rgPiltover from '@main-window/assets/hub/region-piltoverzaun.webp'
import rgRuneterra from '@main-window/assets/hub/region-runeterra.webp'
import nameplateUrl from '@main-window/assets/hub/hx-nameplate.webp'
import roseUrl from '@main-window/assets/hub/hx-rose.webp'
import spineUrl from '@main-window/assets/hub/hx-spine.webp'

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
const createCustom = () =>
  guard(async () => {
    const name = lcs.summoner.me?.gameName ?? '召唤师'
    await lc.api.lobby.createCustomLobby('CLASSIC', 11, 'AllAllowed', `${name}的房间`, null, true)
    pushLog('LOBBY', '已创建自定义房间', 'ok')
  }, '创建自定义房间失败')

// 1.6.68：快速开始 = 选模式（城邦徽记）+ 一个「开始」按钮
const REGION_ICONS: Record<string, string> = {
  piltoverzaun: rgPiltover,
  freljord: rgFreljord,
  demacia: rgDemacia,
  noxus: rgNoxus,
  ionia: rgIonia,
  bandlecity: rgBandle,
  runeterra: rgRuneterra
}
const regionIcon = (r: string) => REGION_ICONS[r] ?? rgRuneterra
const modes = computed(() => [
  ...quick.value.map((q) => ({ ...q, custom: false })),
  { ...QUICK_CUSTOM, queueId: 0, custom: true }
])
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
  if (m.custom) void createCustom()
  else void createLobby(m.queueId, m.label)
}
const startSearch = () => guard(() => lc.api.lobby.searchMatch(), '开始匹配失败')
const cancelSearch = () => guard(() => lc.api.lobby.deleteSearchMatch(), '取消匹配失败')

// ===== 播报 =====
const logTail = computed(() => entries.value.slice(-12))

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
  return topPicks(rows, lowSampleThreshold(rows.map((r) => r.pickRate)), 5)
})
const openChampion = (id: number) =>
  void router.replace({ name: 'aram', query: { champion: String(id) } })

// ===== 1.6.68：我的皮肤（跟着选的英雄走；没选人时用近期本命） =====
const skinChamp = computed(() =>
  lcs.isConnected ? myChamp.value || record.value.topChampion?.id || 0 : 0
)
const equippedSkin = computed(() =>
  myChamp.value ? (lcs.champSelect.skinSelectorInfo?.selectedSkinId ?? null) : null
)
const skinData = shallowRef<{ champ: number; items: ChampionSkinItem[] }>({ champ: 0, items: [] })
watch(
  () => [skinChamp.value, lcs.summoner.me?.summonerId ?? 0] as const,
  async ([champ, sid]) => {
    if (!champ || !sid) {
      skinData.value = { champ: 0, items: [] }
      return
    }
    if (skinData.value.champ === champ && skinData.value.items.length) return
    try {
      const { data } = await lc.api.champions.getChampionSkins(sid, champ)
      if (skinChamp.value === champ) skinData.value = { champ, items: data ?? [] }
    } catch {
      skinData.value = { champ, items: [] }
    }
  },
  { immediate: true }
)
const mySkins = computed(() => pickOwnedSkins(skinData.value.items, equippedSkin.value, 3))
const pickedSkin = ref(0)
watch(skinChamp, () => (pickedSkin.value = 0))
const shownSkin = computed(
  () =>
    mySkins.value.list.find((s) => s.id === pickedSkin.value) ??
    mySkins.value.list.find((s) => s.id === equippedSkin.value) ??
    mySkins.value.list[0] ??
    null
)
// 连上且拿到皮肤 → 背景用选中的皮肤原画；否则臻彩轮换
const skinBg = computed(() => {
  const s = shownSkin.value
  const p = s?.uncenteredSplashPath || s?.splashPath
  return p ? LeagueClientRenderer.url(p) : ''
})
const useSkinBg = computed(() => !!skinBg.value)
watch(skinBg, (u) => {
  if (!u) return void nextArt()
  const back = bgFront.value === 0 ? 1 : 0
  const layers = [...bgLayers.value] as [string, string]
  layers[back] = u
  bgLayers.value = layers
  bgFront.value = back
})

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
  if (!list.length || useSkinBg.value) return
  // 最多试 5 张（个别老臻彩没有横版原画）
  for (let k = 0; k < 5; k++) {
    artIdx.value = (artIdx.value + 1) % list.length
    const art = list[artIdx.value]
    if (await preload(art.url)) {
      if (useSkinBg.value) return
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
  const sk = shownSkin.value
  if (useSkinBg.value && sk) {
    const champ = champName(skinChamp.value)
    const series = sk.isBase ? '经典' : sk.name.replace(champ, '').trim() || sk.name
    return { champ, series, chroma: '', heroId: skinChamp.value }
  }
  const a = currentArt.value
  if (!a) return null
  const parts = a.name.split(/\s+/).filter(Boolean)
  const champ = lcs.gameData.champions[a.heroId]?.name ?? parts[1] ?? ''
  const series = parts[0] ?? ''
  const chroma = parts.slice(2).join(' ')
  return { champ, series, chroma, heroId: a.heroId }
})
// 没连接时「我的皮肤」位置展示接下来的 3 张臻彩
const prestigeCards = computed(() => {
  const list = arts.value
  if (!list.length) return []
  return [1, 2, 3].map((k) => list[(Math.max(artIdx.value, 0) + k) % list.length])
})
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

.deck {
  padding: 14px 44px 16px;
}
.deck__art {
  background-position: center 18%;
}
.deck__shade {
  background:
    linear-gradient(
      90deg,
      rgba(2, 14, 20, 0.97) 0%,
      rgba(2, 14, 20, 0.8) 22%,
      rgba(2, 14, 20, 0.12) 38%,
      rgba(2, 14, 20, 0.04) 50%,
      rgba(2, 14, 20, 0.12) 62%,
      rgba(2, 14, 20, 0.8) 78%,
      rgba(2, 14, 20, 0.97) 100%
    ),
    linear-gradient(0deg, rgba(1, 10, 19, 0.9), transparent 30%),
    linear-gradient(180deg, rgba(1, 10, 19, 0.6), transparent 14%);
}
.deck__spine {
  position: absolute;
  top: 70px;
  bottom: 20px;
  width: 38px;
  background: var(--spine) center / contain no-repeat;
  filter: drop-shadow(0 4px 8px #000);
}
.deck__spine.is-l {
  left: 3px;
}
.deck__spine.is-r {
  right: 3px;
  transform: scaleX(-1);
}
.body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(300px, 340px) minmax(220px, 1fr) minmax(300px, 340px);
  gap: 22px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
}
.plate {
  flex-shrink: 0;
  height: 82px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 46px 8px;
  background: var(--plate) center / 100% 100% no-repeat;
  filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.6));
  min-width: 0;
}
.plate__name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--serif);
  font-size: 28px;
  font-weight: 900;
  line-height: 1.1;
  letter-spacing: 6px;
  text-shadow: 0 2px 8px #000;
}
.plate__sub {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 3px;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--gold-2);
}
.t5 {
  display: flex;
  gap: 10px;
}
.t5__c {
  position: relative;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.t5__img {
  display: block;
  width: 36px;
  height: 36px;
  border: 2px solid var(--gold-3);
  transition: border-color 0.2s;
}
.t5__c:first-child .t5__img {
  border-color: var(--gold-1);
  box-shadow: 0 0 10px rgba(200, 170, 110, 0.6);
}
.t5__c:hover .t5__img {
  border-color: var(--hex);
}
.t5__n {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 15px;
  height: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: rotate(45deg);
  background: linear-gradient(135deg, var(--gold-1), var(--gold-3));
  box-shadow: 0 2px 4px #000;
}
.t5__n span {
  transform: rotate(-45deg);
  font-family: var(--serif);
  font-size: 9px;
  font-weight: 700;
  color: var(--ink);
}
.glass {
  position: relative;
  padding: 0 14px 10px;
  border: 1px solid rgba(240, 230, 210, 0.26);
  border-radius: 6px;
  background: linear-gradient(180deg, rgba(40, 70, 80, 0.45), rgba(8, 20, 28, 0.6));
  backdrop-filter: blur(14px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 10px 24px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  min-height: 0;
}
.glass .hd {
  margin: 0 -14px 8px;
  padding: 8px 14px;
  background: linear-gradient(90deg, rgba(200, 170, 110, 0.24), rgba(200, 170, 110, 0.04));
}
.glass--fill {
  flex: 1;
}
.frame__in {
  padding: 0 14px 12px;
}
.frame .hd {
  margin: 0 -14px 10px;
}
.rec {
  gap: 14px;
}
.wr {
  width: 86px;
  height: 86px;
}
.wr__in b {
  font-size: 25px;
}
.rec__stats dd {
  font-size: 18px;
}
.rec__stats dd i {
  margin: 0 2px;
}
.tiles {
  margin-top: 10px;
}
.skins {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  height: 172px;
}
.sk {
  position: relative;
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-image: linear-gradient(180deg, var(--gold-1), var(--gold-3) 50%, var(--gold-2)) 1;
  background: #000;
  color: inherit;
  cursor: pointer;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.6);
}
.sk__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 14%;
  transition: transform 0.5s;
}
.sk__img--wide {
  object-position: 50% 25%;
}
.sk:hover .sk__img {
  transform: scale(1.05);
}
.sk::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(1, 10, 19, 0.95), transparent 48%);
  pointer-events: none;
}
.sk.is-on {
  border-image: linear-gradient(180deg, var(--hex-l), var(--hex)) 1;
  box-shadow: 0 0 14px rgba(10, 200, 185, 0.5);
}
.sk__tag {
  position: absolute;
  z-index: 1;
  top: 5px;
  left: 50%;
  transform: translateX(-50%);
  padding: 0 6px;
  background: var(--hex);
  color: var(--ink);
  font-style: normal;
  font-size: 10px;
  white-space: nowrap;
}
.sk__name {
  position: absolute;
  z-index: 1;
  left: 4px;
  right: 4px;
  bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
  font-size: 12px;
}
.qs {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qs__modes {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}
.md {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 5px 0 4px;
  border: 1px solid rgba(200, 170, 110, 0.2);
  background: linear-gradient(180deg, rgba(10, 30, 36, 0.75), rgba(2, 12, 18, 0.85));
  color: var(--grey);
  cursor: pointer;
  transition: all 0.2s;
}
.md__icon {
  width: 26px;
  height: 26px;
  object-fit: contain;
  filter: grayscale(0.6) brightness(0.8);
  transition: filter 0.2s;
}
.md__txt {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  line-height: 1.3;
}
.md:hover:not(:disabled) .md__icon,
.md.is-on .md__icon {
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.35));
}
.md.is-on {
  border-color: var(--gold-2);
  background: linear-gradient(180deg, rgba(200, 170, 110, 0.28), rgba(200, 170, 110, 0.06));
  color: var(--gold-1);
}
.md:disabled {
  cursor: default;
  opacity: 0.55;
}
.play {
  position: relative;
  height: 50px;
  padding: 2px;
  border: 0;
  background: linear-gradient(
    180deg,
    var(--gold-1),
    var(--gold-2) 35%,
    var(--gold-3) 70%,
    var(--gold-2)
  );
  clip-path: polygon(
    14px 0,
    calc(100% - 14px) 0,
    100% 50%,
    calc(100% - 14px) 100%,
    14px 100%,
    0 50%
  );
  cursor: pointer;
}
.play__in {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 0 24px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(205, 250, 250, 0.25), transparent 60%),
    linear-gradient(180deg, #0f4a52, #072a31 55%, #04191e);
  clip-path: polygon(
    13px 0,
    calc(100% - 13px) 0,
    100% 50%,
    calc(100% - 13px) 100%,
    13px 100%,
    0 50%
  );
}
.play__in b {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 6px;
  color: var(--gold-1);
  text-shadow: 0 0 10px rgba(10, 200, 185, 0.8);
  white-space: nowrap;
}
.play__in small {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--hex-l);
}
.play:hover:not(:disabled) .play__in {
  background:
    radial-gradient(ellipse at 50% 0%, rgba(205, 250, 250, 0.4), transparent 65%),
    linear-gradient(180deg, #146470, #0a3a44 55%, #052228);
}
.play.is-cancel .play__in {
  background: linear-gradient(180deg, #5a1a22, #2a0c10);
}
.play.is-cancel .play__in b {
  text-shadow: 0 0 10px var(--red);
}
.play:disabled {
  cursor: default;
  filter: grayscale(0.7) brightness(0.75);
}
.mid {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 64px;
  gap: 6px;
  min-width: 0;
}
.rose {
  position: relative;
  width: 176px;
  height: 176px;
  flex-shrink: 0;
  background-position: center;
  background-size: 86%;
  background-repeat: no-repeat;
  filter: drop-shadow(0 0 22px rgba(255, 150, 200, 0.3)) drop-shadow(0 8px 14px rgba(0, 0, 0, 0.7));
}
.rose svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.rose__trk {
  fill: none;
  stroke: rgba(10, 200, 185, 0.15);
  stroke-width: 4;
}
.rose__prg {
  fill: none;
  stroke: var(--hex);
  stroke-width: 4;
  stroke-linecap: round;
  transform: rotate(-90deg);
  transform-origin: 100px 100px;
  filter: drop-shadow(0 0 5px var(--hex));
  transition: stroke-dasharray 0.8s;
}
.rose.is-off {
  filter: grayscale(0.6) drop-shadow(0 8px 14px rgba(0, 0, 0, 0.7));
}
.mm {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
  text-align: center;
  text-shadow: 0 2px 6px #000;
}
.mm small {
  font-size: 11px;
  letter-spacing: 4px;
  color: var(--hex-l);
}
.mm b {
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: 4px;
  text-shadow:
    0 0 14px rgba(10, 200, 185, 0.7),
    0 2px 6px #000;
}
.mm b.is-timer {
  font-size: 38px;
  letter-spacing: 3px;
}
.mm span {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--gold-1);
  opacity: 0.85;
}
.mm__act {
  min-height: 34px;
  margin-top: 6px;
}
.ghost {
  height: 32px;
  padding: 0 20px;
  border: 1px solid rgba(10, 200, 185, 0.7);
  background: rgba(2, 20, 26, 0.75);
  color: var(--hex-l);
  font-size: 13px;
  letter-spacing: 3px;
  cursor: pointer;
}
.ghost:hover:not(:disabled) {
  box-shadow: 0 0 12px rgba(10, 200, 185, 0.4);
}
.ghost.is-red {
  border-color: rgba(232, 64, 87, 0.8);
  background: rgba(40, 10, 14, 0.75);
  color: #ffd6d6;
}
.log {
  font-size: 12px;
  line-height: 1.85;
}
@media (max-width: 1180px) {
  .body {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .mid {
    grid-column: 1 / -1;
    order: -1;
    padding-top: 0;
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
