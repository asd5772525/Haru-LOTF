<template>
  <!-- 1.6.65：指挥台。把战绩、系统状态、当前阶段、播报、好友、本版前五放在一屏，全部是已有数据，不新增后台请求以外的东西 -->
  <div class="hub">
    <div class="hub__grid">
      <!-- 左上：战绩 -->
      <section class="panel rec">
        <header class="panel__head">
          <span>// COMBAT RECORD</span><small>近 {{ record.total || 20 }} 场</small>
        </header>
        <template v-if="record.total">
          <div class="rec__top">
            <svg class="rec__ring" viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r="32" class="rec__ring-bg" />
              <circle
                cx="40"
                cy="40"
                r="32"
                class="rec__ring-fg"
                :stroke-dasharray="`${(winRate * 201).toFixed(1)} 201`"
              />
            </svg>
            <div>
              <b class="rec__wr" :class="winRate >= 0.5 ? 'is-good' : 'is-bad'">{{
                pct(winRate)
              }}</b>
              <small class="rec__sub"
                >胜率 · {{ record.wins }} 胜 {{ record.total - record.wins }} 负</small
              >
            </div>
          </div>
          <div class="rec__strip" :title="'左边是最近一局'">
            <i v-for="g in record.games" :key="g.gameId" :class="g.win ? 'w' : 'l'" />
          </div>
          <dl class="kv">
            <dt>当前状态</dt>
            <dd :class="record.streak > 0 ? 'gold' : record.streak < 0 ? 'red' : ''">
              {{ streakText }}
            </dd>
            <dt>场均 KDA</dt>
            <dd>{{ record.kda.toFixed(1) }}</dd>
            <template v-if="record.topChampion">
              <dt>用得最多</dt>
              <dd>
                {{ champName(record.topChampion.id) }} · {{ record.topChampion.games }} 场
                {{ pct(record.topChampion.wins / record.topChampion.games) }}
              </dd>
            </template>
          </dl>
          <button class="panel__link" @click="goMyHistory">查看我的战绩 →</button>
        </template>
        <p v-else class="panel__empty">
          {{
            lcs.isConnected
              ? recordLoading
                ? '读取中…'
                : '最近没有对局记录'
              : '连上客户端后显示最近 20 场'
          }}
        </p>
      </section>

      <!-- 中：当前阶段 -->
      <section class="core" :class="`is-${status.tone}`">
        <svg class="core__ring" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="190" class="r0" />
          <circle cx="200" cy="200" r="168" class="r1" />
          <circle cx="200" cy="200" r="168" class="r1-arc" stroke-dasharray="330 1056" />
          <circle cx="200" cy="200" r="148" class="r2" />
          <circle cx="200" cy="200" r="130" class="r3" />
          <circle cx="200" cy="200" r="148" class="r2-arc" stroke-dasharray="90 930" />
        </svg>
        <div class="core__body">
          <small class="core__label">STATUS · 当前阶段</small>
          <b class="core__text">{{ status.title }}</b>
          <span v-if="status.timer" class="core__timer">{{ status.timer }}</span>
          <span v-if="status.sub" class="core__sub">{{ status.sub }}</span>
          <button v-if="status.action" class="core__action" @click="status.action.run">
            {{ status.action.label }}
          </button>
        </div>
        <span class="core__corner core__corner--l" :class="lcs.isConnected ? 'ok' : ''">
          LCU · {{ lcs.isConnected ? 'LINK OK' : 'STANDBY' }}
        </span>
        <span class="core__corner core__corner--r">
          自动接受 · {{ ags.settings.autoAcceptEnabled ? 'ON' : 'OFF' }}
        </span>
      </section>

      <!-- 右上：播报 -->
      <section class="panel log">
        <header class="panel__head">
          <span>// HARU LOG · 播报</span><small class="live">LIVE</small>
        </header>
        <div class="log__list">
          <p v-for="(e, i) in logTail" :key="e.t + ':' + i">
            <time>{{ formatLogTime(e.t) }}</time>
            <span class="tag" :class="`is-${e.tone}`">[{{ e.tag }}]</span>
            <span class="txt">{{ e.text }}</span>
          </p>
          <p class="log__idle">
            <time>{{ clock }}</time
            ><span class="txt teal">待命</span><i class="cursor" />
          </p>
        </div>
      </section>

      <!-- 左下：系统 -->
      <section class="panel sys">
        <header class="panel__head">
          <span>// SYSTEM</span><small>HARU {{ as.version }}</small>
        </header>
        <div v-if="update" class="sys__update">
          <div class="sys__row">
            <span>在线更新</span><b :class="update.cls">{{ update.text }}</b>
          </div>
          <div v-if="update.progress !== null" class="sys__bar">
            <i :style="{ width: `${update.progress}%` }" />
          </div>
        </div>
        <dl class="kv">
          <dt>大乱斗数据</dt>
          <dd>
            <span class="chip">{{ heroRank?.patch ? `国服 ${heroRank.patch}` : '读取中' }}</span>
          </dd>
          <dt>客户端</dt>
          <dd>
            <span class="chip" :class="lcs.isConnected ? '' : 'dim'">{{
              lcs.isConnected ? '已就绪' : '待命'
            }}</span>
          </dd>
          <dt>语音播报</dt>
          <dd>
            <button class="chip gold" @click="cycleVoice">{{ voiceLabel }}</button>
          </dd>
        </dl>
      </section>

      <!-- 右下：好友 -->
      <section class="panel fr">
        <header class="panel__head">
          <span>// FRIENDS</span><small>{{ friends.length ? `${friends.length} 在线` : '' }}</small>
        </header>
        <ul v-if="friends.length" class="fr__list">
          <li v-for="f in friends" :key="f.puuid">
            <i
              class="dot"
              :class="f.statusText === '游戏中' ? 'gold' : f.statusText === '离开' ? 'dim' : ''"
            />
            <span class="fr__name">
              <StreamerModeMaskedText>{{ f.gameName }}</StreamerModeMaskedText>
            </span>
            <b>{{ f.statusText }}</b>
          </li>
        </ul>
        <p v-else class="panel__empty">
          {{ lcs.isConnected ? '没有在线好友' : '连上客户端后显示' }}
        </p>
      </section>

      <!-- 底：本版前五 -->
      <section class="panel intel">
        <header class="panel__head">
          <span>// INTEL · 本版大乱斗 TOP 5</span>
          <small>{{ heroRank?.patch ? `国服 · ${heroRank.patch}` : '' }}</small>
        </header>
        <div v-if="top.length" class="intel__grid">
          <button v-for="(c, i) in top" :key="c.id" class="intel__card" @click="openChampion(c.id)">
            <span class="intel__no">0{{ i + 1 }}</span>
            <ChampionIcon class="intel__icon" :champion-id="c.id" />
            <span class="intel__text">
              <b>{{ champName(c.id) }}</b>
              <small>胜率 {{ pct(c.winRate) }}</small>
            </span>
            <span class="intel__bar"><i :style="{ width: barWidth(c.winRate) }" /></span>
          </button>
        </div>
        <p v-else class="panel__empty">读取国服榜单中…</p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { buildBoardRows, lowSampleThreshold, topPicks } from '@shared/haru/aram-hero-board'
import { formatLogTime } from '@shared/haru/haru-log'
import { type HubRecord, onlineFriends, summarizeRecentGames } from '@shared/haru/hub'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { useIntervalFn } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import { mmss, LCU_PHASE_TEXT } from '@main-window/components/topbar/hint-status'
import { useHaruLog } from '@main-window/composables/haru-log'
import { voiceLevel } from '@main-window/composables/haru-prefs'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ipc = useInstance(AkariIpcRenderer)
const as = useAppCommonStore()
const ags = useAutoGameflowStore()
const sus = useSelfUpdateStore()
const router = useRouter()
const { entries } = useHaruLog()
const { status: tftStatus } = useTftClientStatus()

const champName = (id: number) => lcs.gameData.champions[id]?.name ?? `#${id}`
const pct = (r: number | null | undefined) =>
  typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-'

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
  return s > 0 ? '上一把赢了' : s < 0 ? '上一把输了' : '-'
})
const goMyHistory = () => {
  void router.replace({ name: 'player-tabs' })
}

// ===== 当前阶段 =====
const nowTs = ref(Date.now())
useIntervalFn(() => (nowTs.value = Date.now()), 1000)
const clock = computed(() => formatLogTime(nowTs.value))

const status = computed<{
  tone: 'live' | 'idle' | 'off'
  title: string
  timer: string
  sub: string
  action: { label: string; run: () => void } | null
}>(() => {
  const phase = lcs.gameflow.phase
  if (lcs.isConnected && phase && phase !== 'None') {
    const queue =
      lcs.gameflow.session?.gameData?.queue?.description ||
      lcs.gameflow.session?.gameData?.queue?.name ||
      ''
    const title = LCU_PHASE_TEXT[phase] ?? phase
    let timer = ''
    if (phase === 'Matchmaking' && typeof lcs.matchmaking.search?.timeInQueue === 'number') {
      timer = mmss(lcs.matchmaking.search.timeInQueue)
    }
    let action: { label: string; run: () => void } | null = null
    if (['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'].includes(phase)) {
      action = { label: '查看当前对局', run: () => void router.replace({ name: 'ongoing-game' }) }
    }
    return { tone: 'live', title, timer, sub: queue, action }
  }
  const st = tftStatus.value
  if (st?.clientActive) {
    return {
      tone: 'live',
      title: '云顶',
      timer: '',
      sub: '云顶客户端已打开',
      action: { label: '去云顶', run: () => void router.replace({ name: 'tft' }) }
    }
  }
  if (lcs.isConnected)
    return {
      tone: 'idle',
      title: '待命',
      timer: '',
      sub: '在主界面 · 开房间后自动切到对应页面',
      action: null
    }
  return {
    tone: 'off',
    title: '待命',
    timer: '',
    sub: '等候召唤师 · 点左上角 HARU 启动 WeGame',
    action: null
  }
})

// ===== 播报 =====
const logTail = computed(() => entries.value.slice(-10))

// ===== 系统 =====
const update = computed(() => {
  const p = sus.updateProgressInfo
  if (p?.phase === 'downloading') {
    const v = Math.round(Math.min(1, Math.max(0, p.downloadingProgress)) * 100)
    return { text: `下载中 ${v}%`, progress: v, cls: 'teal' }
  }
  if (p?.phase === 'waiting-for-restart') return { text: '重启以更新', progress: 100, cls: 'gold' }
  if (p?.phase === 'download-failed') return { text: '下载失败', progress: null, cls: 'red' }
  if (sus.releaseInfo?.isNew)
    return { text: `新版本 ${sus.releaseInfo.version}`, progress: null, cls: 'gold' }
  return { text: '已是最新', progress: null, cls: '' }
})
const voiceLabel = computed(
  () => VOICE_LEVELS.find((l) => l.value === voiceLevel.value)?.label ?? '适中'
)
const cycleVoice = () => {
  const i = VOICE_LEVELS.findIndex((l) => l.value === voiceLevel.value)
  voiceLevel.value = VOICE_LEVELS[(i + 1) % VOICE_LEVELS.length].value
}

// ===== 好友（连上时读一次，之后跟 LCU 推送） =====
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
const friends = computed(() => onlineFriends(rawFriends.value, 6))

// ===== 本版前五（国服榜，主进程有缓存） =====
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
const openChampion = (id: number) => {
  void router.replace({ name: 'aram', query: { champion: String(id) } })
}
</script>

<style scoped>
.hub {
  --hub-teal: #3fd0c2;
  --hub-blue: #5cc8ff;
  --hub-gold: #d4af37;
  --hub-red: #ff6b6b;
  --hub-line: rgba(92, 200, 255, 0.22);
  height: 100%;
  overflow-y: auto;
  padding: 16px 20px 20px;
  box-sizing: border-box;
  background:
    linear-gradient(rgba(92, 200, 255, 0.035) 1px, transparent 1px) 0 0 / 100% 28px,
    radial-gradient(ellipse at 50% 35%, rgba(63, 208, 194, 0.08), transparent 60%);
  color: #dfe6ee;
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
.hub__grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(320px, 1.25fr) minmax(260px, 1fr);
  grid-template-rows: auto auto auto;
  grid-template-areas:
    'rec core log'
    'sys core fr'
    'intel intel intel';
  gap: 14px;
  max-width: 1500px;
  margin: 0 auto;
}
.rec {
  grid-area: rec;
}
.sys {
  grid-area: sys;
}
.core {
  grid-area: core;
}
.log {
  grid-area: log;
}
.fr {
  grid-area: fr;
}
.intel {
  grid-area: intel;
}

.panel {
  position: relative;
  padding: 14px 16px;
  border: 1px solid var(--hub-line);
  background: linear-gradient(180deg, rgba(10, 30, 48, 0.72), rgba(4, 12, 20, 0.72));
  clip-path: polygon(
    14px 0,
    100% 0,
    100% calc(100% - 14px),
    calc(100% - 14px) 100%,
    0 100%,
    0 14px
  );
  min-width: 0;
}
.panel__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 12px;
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  font-size: 11px;
  letter-spacing: 3px;
  color: var(--hub-blue);
}
.panel__head small {
  letter-spacing: 2px;
  color: rgba(92, 200, 255, 0.55);
}
.panel__head .live {
  color: var(--hub-teal);
}
.panel__empty {
  margin: 8px 0;
  font-size: 12px;
  color: rgba(223, 230, 238, 0.5);
}
.panel__link {
  margin-top: 10px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--hub-blue);
  font-size: 12px;
  cursor: pointer;
}
.panel__link:hover {
  color: #fff;
}

.kv {
  display: grid;
  grid-template-columns: auto 1fr;
  row-gap: 9px;
  margin: 0;
  font-size: 13px;
}
.kv dt {
  color: rgba(223, 230, 238, 0.62);
}
.kv dd {
  margin: 0;
  text-align: right;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gold {
  color: var(--hub-gold);
}
.red {
  color: var(--hub-red);
}
.teal {
  color: var(--hub-teal);
}

/* 战绩 */
.rec__top {
  display: flex;
  align-items: center;
  gap: 14px;
}
.rec__ring {
  width: 72px;
  height: 72px;
  transform: rotate(-90deg);
  flex-shrink: 0;
}
.rec__ring-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.07);
  stroke-width: 7;
}
.rec__ring-fg {
  fill: none;
  stroke: var(--hub-teal);
  stroke-width: 7;
  stroke-linecap: round;
  filter: drop-shadow(0 0 4px rgba(63, 208, 194, 0.6));
}
.rec__wr {
  display: block;
  font-size: 26px;
  line-height: 1.1;
}
.rec__wr.is-good {
  color: var(--hub-teal);
}
.rec__wr.is-bad {
  color: var(--hub-red);
}
.rec__sub {
  font-size: 12px;
  color: rgba(223, 230, 238, 0.6);
}
.rec__strip {
  display: flex;
  gap: 3px;
  margin: 12px 0 12px;
}
.rec__strip i {
  flex: 1;
  height: 8px;
  max-width: 18px;
  border-radius: 1px;
}
.rec__strip .w {
  background: var(--hub-teal);
}
.rec__strip .l {
  background: var(--hub-red);
  opacity: 0.85;
}

/* 中心 */
.core {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 420px;
}
.core__ring {
  position: absolute;
  width: min(100%, 440px);
  aspect-ratio: 1;
}
.core__ring circle {
  fill: none;
}
.r0 {
  stroke: rgba(92, 200, 255, 0.14);
  stroke-dasharray: 2 6;
}
.r1 {
  stroke: rgba(63, 208, 194, 0.16);
  stroke-width: 2;
}
.r1-arc {
  stroke: var(--hub-teal);
  stroke-width: 4;
  stroke-linecap: round;
  transform-origin: 200px 200px;
  filter: drop-shadow(0 0 6px rgba(63, 208, 194, 0.7));
}
.r2 {
  stroke: rgba(92, 200, 255, 0.3);
  stroke-width: 10;
  stroke-dasharray: 2 5;
}
.r2-arc {
  stroke: var(--hub-gold);
  stroke-width: 3;
  transform-origin: 200px 200px;
}
.r3 {
  stroke: rgba(212, 175, 55, 0.25);
  stroke-dasharray: 18 10;
}
.is-live .r1-arc {
  animation: hub-spin 6s linear infinite;
}
.is-live .r2-arc {
  animation: hub-spin 9s linear infinite reverse;
}
.is-off .r1-arc,
.is-off .r2-arc {
  opacity: 0.35;
}
@keyframes hub-spin {
  to {
    transform: rotate(360deg);
  }
}
.core__body {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 240px;
  text-align: center;
}
.core__label {
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  font-size: 11px;
  letter-spacing: 4px;
  color: rgba(92, 200, 255, 0.7);
}
.core__text {
  font-size: 40px;
  letter-spacing: 6px;
  color: #f2f6fa;
  text-shadow: 0 0 18px rgba(92, 200, 255, 0.45);
}
.core__timer {
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 28px;
  color: var(--hub-teal);
}
.core__sub {
  padding: 4px 12px;
  border-top: 1px solid rgba(212, 175, 55, 0.35);
  border-bottom: 1px solid rgba(212, 175, 55, 0.35);
  font-size: 12px;
  color: #e9cf7f;
}
.core__action {
  margin-top: 4px;
  padding: 5px 14px;
  border: 1px solid rgba(63, 208, 194, 0.5);
  background: rgba(63, 208, 194, 0.08);
  color: var(--hub-teal);
  font-size: 12px;
  cursor: pointer;
}
.core__action:hover {
  background: rgba(63, 208, 194, 0.18);
}
.core__corner {
  position: absolute;
  bottom: 14px;
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  font-size: 11px;
  letter-spacing: 2px;
  color: rgba(223, 230, 238, 0.45);
}
.core__corner.ok {
  color: var(--hub-gold);
}
.core__corner--l {
  left: 8px;
}
.core__corner--r {
  right: 8px;
}

/* 播报 */
.log__list {
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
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
  color: rgba(92, 200, 255, 0.5);
}
.log__list .tag {
  flex-shrink: 0;
  color: #8a94a6;
}
.tag.is-ok {
  color: var(--hub-teal);
}
.tag.is-warn {
  color: var(--hub-gold);
}
.tag.is-bad {
  color: var(--hub-red);
}
.log__list .txt {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cursor {
  width: 8px;
  height: 14px;
  margin-top: 4px;
  background: var(--hub-teal);
  animation: hub-blink 1s steps(2) infinite;
}
@keyframes hub-blink {
  50% {
    opacity: 0;
  }
}

/* 系统 */
.sys__update {
  margin-bottom: 12px;
}
.sys__row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}
.sys__row span {
  color: rgba(223, 230, 238, 0.62);
}
.sys__bar {
  height: 6px;
  margin-top: 8px;
  background: repeating-linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.07) 0 16px,
    transparent 16px 19px
  );
}
.sys__bar i {
  display: block;
  height: 100%;
  background: repeating-linear-gradient(90deg, var(--hub-teal) 0 16px, transparent 16px 19px);
  transition: width 0.3s;
}
.chip {
  display: inline-block;
  padding: 1px 10px;
  border: 1px solid rgba(63, 208, 194, 0.45);
  background: transparent;
  color: var(--hub-teal);
  font-size: 12px;
  font-weight: 500;
  font-family: Consolas, 'Cascadia Mono', 'Microsoft YaHei', monospace;
}
.chip.dim {
  border-color: rgba(255, 255, 255, 0.18);
  color: rgba(223, 230, 238, 0.6);
}
.chip.gold {
  border-color: rgba(212, 175, 55, 0.55);
  color: #e9cf7f;
  cursor: pointer;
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
  color: var(--hub-teal);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--hub-teal);
  flex-shrink: 0;
}
.dot.gold {
  background: var(--hub-gold);
}
.dot.dim {
  background: #6b7280;
}

/* 前五 */
.intel__grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}
.intel__card {
  position: relative;
  display: grid;
  grid-template-columns: 44px 1fr;
  grid-template-rows: auto auto;
  column-gap: 10px;
  row-gap: 8px;
  padding: 10px 12px;
  border: 1px solid rgba(92, 200, 255, 0.2);
  background: rgba(10, 30, 48, 0.55);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s;
}
.intel__card:hover {
  border-color: rgba(212, 175, 55, 0.6);
}
.intel__no {
  position: absolute;
  top: 6px;
  right: 10px;
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 20px;
  color: rgba(212, 175, 55, 0.4);
}
.intel__icon {
  width: 44px;
  height: 44px;
  border: 1px solid rgba(212, 175, 55, 0.5);
  border-radius: 6px;
  overflow: hidden;
}
.intel__text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}
.intel__text b {
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.intel__text small {
  font-size: 12px;
  color: var(--hub-teal);
}
.intel__bar {
  grid-column: 1 / -1;
  height: 3px;
  background: rgba(255, 255, 255, 0.07);
}
.intel__bar i {
  display: block;
  height: 100%;
  background: var(--hub-gold);
}

@media (max-width: 1100px) {
  .hub__grid {
    grid-template-columns: 1fr 1fr;
    grid-template-areas:
      'core core'
      'rec log'
      'sys fr'
      'intel intel';
  }
  .core {
    min-height: 360px;
  }
  .intel__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
