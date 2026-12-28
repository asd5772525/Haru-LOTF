<template>
  <!-- 1.6.69：指挥台「城邦」主题。整页是一个城邦场景（跟随当前英雄出身，可手动固定），
       设计稿舞台 1280×760 等比缩放；每个城邦有自己的布局、物件、叫法、专属模块和战记。 -->
  <div ref="wrap" class="rg-wrap" :class="[`m-${theme.material}`, `r-${theme.key}`]" :style="vars">
    <div class="stage" :style="stageStyle">
      <!-- ===== 场景 ===== -->
      <div class="sky" aria-hidden="true" />
      <img
        v-for="(d, i) in theme.decor"
        :key="`${theme.key}-${i}`"
        class="decor"
        :class="{ 'is-main': d.a === 'main' }"
        :src="asset(d.a)"
        alt=""
        draggable="false"
        :style="{
          left: `${d.x}px`,
          top: `${d.y}px`,
          width: `${d.w}px`,
          zIndex: d.z ?? 0,
          opacity: d.o ?? 1,
          transform: d.flip ? 'scaleX(-1)' : undefined
        }"
      />
      <!-- 1.6.79：氛围件（雾带 / 拱门顶饰 / 火盆 / 光点），不接收鼠标、不压文字 -->
      <img
        v-for="(d, i) in atmos"
        :key="`${theme.key}-at-${i}`"
        class="atmos"
        :class="`atmos--${d.a}`"
        :src="ATMOS_URLS[`../../assets/hub/atmos/${d.a}.webp`]"
        alt=""
        draggable="false"
        :style="{
          left: `${d.x}px`,
          top: `${d.y}px`,
          width: `${d.w}px`,
          zIndex: d.z ?? 0,
          opacity: d.o ?? 1,
          transform: d.flip ? 'scaleX(-1)' : undefined
        }"
      />
      <div class="particles" :class="`p-${theme.particle}`" aria-hidden="true">
        <i
          v-for="(p, i) in particles"
          :key="i"
          :style="{
            left: p.left,
            top: p.top,
            animationDelay: p.animationDelay,
            animationDuration: p.animationDuration,
            opacity: p.opacity,
            '--s': p.scale
          }"
        />
      </div>
      <div class="shade" aria-hidden="true" />

      <!-- ===== 顶部：身份 / 城邦 / 开关 ===== -->
      <header class="top">
        <div class="who panel">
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
                {{ lcs.chat.me?.statusMessage ? `「${lcs.chat.me.statusMessage}」` : '写个签名' }}
              </button>
              <div v-if="statusOpen" class="pop">
                <div class="pop__title">在线状态</div>
                <button
                  v-for="a in HUB_AVAILABILITY_SELECTABLE"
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

        <div ref="regionEl" class="region">
          <button class="region__btn" @click="regionMenu = !regionMenu">
            <img :src="asset(roleAsset(theme, 'crest'))" alt="" class="region__crest" />
            <span class="region__txt">
              <b>{{ theme.name }}</b>
              <small
                >{{ theme.place }} · {{ hubRegionPref === 'auto' ? '跟随英雄' : '已固定' }}</small
              >
            </span>
            ▾
          </button>
          <div v-if="regionMenu" class="pop pop--region">
            <button
              class="pop__item"
              :class="{ 'is-on': hubRegionPref === 'auto' }"
              @click="setRegion('auto')"
            >
              跟随英雄出身
            </button>
            <div class="pop__grid">
              <button
                v-for="k in REGION_KEYS"
                :key="k"
                class="pop__item"
                :class="{ 'is-on': hubRegionPref === k }"
                @click="setRegion(k)"
              >
                {{ REGION_THEMES[k].name }}
              </button>
            </div>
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
          </div>
          <div class="sysline">
            <span>{{ clockDate }} {{ clock }}</span>
            <span :class="update.cls">{{ update.text }}</span>
            <button class="sysline__voice" @click="cycleVoice">语音 · {{ voiceLabel }}</button>
          </div>
        </div>
      </header>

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
      <section
        v-if="lay.record"
        class="slot record panel"
        :class="lay.record.w > lay.record.h ? 'is-h' : 'is-v'"
        :style="box(lay.record)"
      >
        <header class="hd">
          战绩 · 近 {{ record.total || 20 }} 场
          <button class="hd__link" @click="goMyHistory">完整 ›</button>
        </header>
        <template v-if="record.total">
          <div class="rec">
            <div class="rec__big" :class="winRate >= 0.5 ? 'good' : 'bad'">
              {{ Math.round(winRate * 100) }}<i>%</i>
            </div>
            <dl class="rec__stats">
              <div>
                <dt>胜负</dt>
                <dd>{{ record.wins }}胜 {{ record.total - record.wins }}负</dd>
              </div>
              <div>
                <dt>KDA</dt>
                <dd>{{ record.kda.toFixed(1) }}</dd>
              </div>
              <div>
                <dt>状态</dt>
                <dd :class="record.streak >= 2 ? 'good' : record.streak <= -2 ? 'bad' : ''">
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
            <span
              v-for="g in record.games.slice(0, 10)"
              :key="g.gameId"
              class="tile"
              :class="g.win ? 'w' : 'l'"
              :title="`${champName(g.championId)} · ${modeLabel(g.mode)} · ${g.kills}/${g.deaths}/${g.assists}`"
            >
              <ChampionIcon class="tile__img" :champion-id="g.championId" />
            </span>
          </div>
        </template>
        <div v-else class="empty">{{ recordLoading ? '读取中…' : '连上客户端后显示' }}</div>
      </section>

      <!-- ===== 皮肤展示位（每个城邦只有这一处） ===== -->
      <section
        v-if="lay.skins"
        class="slot skins"
        :class="lay.skins.w >= lay.skins.h ? 'is-h' : 'is-v'"
        :style="box(lay.skins)"
      >
        <div class="show">
          <div class="show__main">
            <LcuImage
              v-if="shownSkin"
              :src="
                lay.skins.w >= lay.skins.h
                  ? shownSkin.uncenteredSplashPath || shownSkin.splashPath
                  : shownSkin.loadScreenPath || shownSkin.tilePath
              "
              class="show__img"
            />
            <img
              v-else-if="prestigeCards[0]"
              :src="prestigeCards[0].url"
              class="show__img"
              alt=""
            />
            <div class="show__cap">
              <small>我的皮肤</small>
              <b>{{
                shownSkin
                  ? shownSkin.isBase
                    ? '经典'
                    : skinLabel(shownSkin.name)
                  : (prestigeCards[0]?.name ?? '臻彩藏品')
              }}</b>
              <em v-if="shownSkin && shownSkin.id === equippedSkin">使用中</em>
              <em v-else-if="mySkins.total">已拥有 {{ mySkins.total }}</em>
            </div>
          </div>
          <div class="show__thumbs">
            <template v-if="mySkins.list.length">
              <button
                v-for="s in mySkins.list.filter((x) => x.id !== shownSkin?.id).slice(0, 2)"
                :key="s.id"
                class="show__thumb"
                :title="s.name"
                @click="pickedSkin = s.id"
              >
                <LcuImage :src="s.tilePath || s.loadScreenPath" class="show__img" />
              </button>
            </template>
            <template v-else>
              <span
                v-for="a in prestigeCards.slice(1, 3)"
                :key="a.url"
                class="show__thumb"
                :title="a.name"
              >
                <img :src="a.url" class="show__img" alt="" />
              </span>
            </template>
          </div>
        </div>
      </section>

      <!-- ===== 城邦专属模块 ===== -->
      <section
        v-if="lay.module"
        class="slot module panel"
        :class="lay.module.w > lay.module.h * 1.6 ? 'is-h' : 'is-v'"
        :style="box(lay.module)"
      >
        <div class="mod__title">{{ mod.title }}</div>
        <div class="mod__value">{{ mod.value }}</div>
        <div v-if="mod.items" class="mod__items">
          <span v-for="it in mod.items" :key="it.label">
            <i>{{ it.label }}</i
            ><b>{{ it.value }}</b>
            <em v-if="it.p !== undefined"
              ><u :style="{ width: `${Math.round(it.p * 100)}%` }"
            /></em>
          </span>
        </div>
        <div v-else-if="mod.segments" class="mod__seg">
          <i
            v-for="n in mod.segments.total"
            :key="n"
            :class="{ 'is-on': n <= mod.segments.filled }"
          />
        </div>
        <div v-else class="mod__bar">
          <u :style="{ width: `${Math.round(mod.progress * 100)}%` }" />
        </div>
        <div class="mod__sub">{{ mod.sub }}</div>
      </section>

      <!-- ===== 模式令牌 ===== -->
      <section
        v-if="lay.modes"
        class="slot modes"
        :class="`is-${theme.modes}`"
        :style="box(lay.modes)"
      >
        <button
          v-for="(m, i) in modes"
          :key="m.key"
          class="token"
          :class="{ 'is-on': currentMode?.key === m.key }"
          :style="modeOffset(i, modes.length)"
          :disabled="(phase !== 'None' && phase !== 'Lobby') || busy"
          :title="phase === 'Lobby' ? `切换到${m.label}` : m.label"
          @click="selectMode(m)"
        >
          <span class="token__face"><img :src="regionIcon(m.region)" alt="" /></span>
          <small>{{ m.short }}</small>
        </button>
      </section>

      <!-- ===== 匹配之门 ===== -->
      <section
        v-if="lay.gate"
        class="slot gate"
        :class="`is-${status.tone}`"
        :style="box(lay.gate)"
      >
        <img :src="asset(roleAsset(theme, 'gate'))" class="gate__arch" alt="" draggable="false" />
        <div class="gate__portal">
          <svg viewBox="0 0 100 100" class="gate__ring">
            <circle cx="50" cy="50" r="45" class="gate__track" />
            <circle
              cx="50"
              cy="50"
              r="45"
              class="gate__fill"
              :style="{ strokeDashoffset: `${(1 - gateProgress) * 282.7}` }"
            />
          </svg>
          <div class="gate__swirl" />
        </div>
        <!-- 1.6.71：点门里的光环开始 / 取消（去掉下面的方按钮） -->
        <button
          class="gate__hit"
          :disabled="playAction.disabled"
          :title="phase === 'None' ? currentMode?.label : playAction.sub"
          @click="onPlay"
        >
          <b :class="{ 'is-long': actionWord.length > 3 }">{{ actionWord }}</b>
          <small v-if="gateSub">{{ gateSub }}</small>
        </button>
        <div class="gate__plate">
          <b v-if="status.timer" class="gate__timer">{{ status.timer }}</b>
          <b v-else class="gate__title">{{ status.title }}</b>
          <span class="gate__label">{{
            status.timer ? status.label : status.label === 'STANDBY' ? '' : status.label
          }}</span>
          <small v-if="status.sub" class="gate__sub">{{ status.sub }}</small>
        </div>
      </section>

      <!-- ===== TOP 5 ===== -->
      <section
        v-if="lay.top5"
        class="slot top5"
        :class="lay.top5.w > lay.top5.h ? 'is-h' : 'is-v'"
        :style="box(lay.top5)"
      >
        <header class="top5__hd">大乱斗 TOP 5</header>
        <div class="top5__row">
          <button
            v-for="(r, i) in top"
            :key="r.id"
            class="flag"
            :style="{ '--flag': `url(${asset(roleAsset(theme, 'flag'))})` }"
            :title="`${champName(r.id)} · 胜率 ${pct(r.winRate)}`"
            @click="openChampion(r.id)"
          >
            <ChampionIcon class="flag__icon" :champion-id="r.id" />
            <b>{{ i + 1 }}</b>
          </button>
          <span v-if="!top.length" class="empty">榜单读取中…</span>
        </div>
      </section>

      <!-- ===== 播报 ===== -->
      <section v-if="lay.log" class="slot log panel" :style="box(lay.log)">
        <header class="hd">HARU {{ theme.words.log }}</header>
        <ul class="log__list">
          <li v-for="(e, i) in logTail.slice(-8)" :key="e.t + ':' + i" :class="`is-${e.tone}`">
            <time>{{ formatLogTime(e.t) }}</time>
            <span class="log__tag">{{ TAG_LABEL[e.tag] ?? e.tag }}</span>
            <span class="log__txt">{{ e.text }}</span>
          </li>
          <li v-if="!logTail.length" class="empty">暂无动态</li>
        </ul>
      </section>

      <!-- ===== 好友 ===== -->
      <section
        v-if="lay.friends"
        class="slot friends"
        :class="`is-${theme.friends}`"
        :style="box(lay.friends)"
      >
        <header class="hd">{{ theme.words.friends }} · {{ friends.length }} 在线</header>
        <div class="fr__list">
          <div v-for="f in friends" :key="f.puuid" class="fr" :title="f.gameName">
            <span class="fr__face">
              <LcuImage v-if="f.icon" :src="profileIconUri(f.icon)" class="fr__icon" />
            </span>
            <span class="fr__txt">
              <b
                ><StreamerModeMaskedText>{{ f.gameName }}</StreamerModeMaskedText></b
              >
              <small
                :class="
                  f.statusText === '游戏中'
                    ? 'is-warn'
                    : f.statusText === '离开'
                      ? 'is-off'
                      : 'is-ok'
                "
                >{{ f.statusText }}</small
              >
            </span>
          </div>
          <div v-if="!friends.length" class="empty">
            {{ lcs.isConnected ? '暂无好友在线' : '连上客户端后显示' }}
          </div>
        </div>
      </section>

      <!-- ===== 战记 ===== -->
      <section v-if="lay.strip" class="slot strip" :style="box(lay.strip)">
        <img :src="asset(roleAsset(theme, 'seal'))" class="strip__seal" alt="" />
        <b class="strip__head">{{ story.head }}</b>
        <span class="strip__title">{{ story.title }}</span>
        <span class="strip__text">— {{ story.text }}</span>
        <small class="strip__ver">v{{ as.version }}</small>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import StreamerModeMaskedText from '@renderer-shared/components/StreamerModeMaskedText.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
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
  HUB_AVAILABILITY_SELECTABLE,
  type HubRecord,
  availabilityLabel,
  modeLabel,
  onlineFriends,
  QUICK_CUSTOM,
  pickOwnedSkins,
  quickQueues,
  quickQueuesFromGameQueues,
  type HubGameQueueLike,
  shortNumber,
  summarizeRecentGames
} from '@shared/haru/hub'
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import { type PrestigeArt, shuffleArts } from '@shared/haru/prestige-arts'
import {
  REGION_KEYS,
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
import type { AvailabilityType } from '@shared/http-api-axios-helper/league-client/chat'
import type { ChampionSkinItem } from '@shared/http-api-axios-helper/league-client/champions'
import { onClickOutside, useElementSize, useIntervalFn } from '@vueuse/core'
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

import { LCU_PHASE_TEXT, mmss } from '@main-window/components/topbar/hint-status'
import { pushLog, useHaruLog } from '@main-window/composables/haru-log'
import { hubRegionLast, hubRegionPref, voiceLevel } from '@main-window/composables/haru-prefs'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const ipc = useInstance(AkariIpcRenderer)
const as = useAppCommonStore()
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
// 1.6.71：优先显示客户端返回的原因（之前只显示 Request failed with status code 400）
const errText = (e: unknown) => {
  const r = (e as { response?: { data?: { message?: string; errorCode?: string } } })?.response
    ?.data
  const m = r?.message || r?.errorCode || (e as { message?: string })?.message || String(e)
  return String(m).slice(0, 100)
}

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
const regionMenu = ref(false)
const regionEl = ref<HTMLElement>()
onClickOutside(regionEl, () => (regionMenu.value = false))
const setRegion = (k: string) => {
  hubRegionPref.value = k
  regionMenu.value = false
}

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

// 模式令牌：弧形 / 阶梯 时每个令牌的位移
const modeOffset = (i: number, n: number) => {
  const s = theme.value.modes
  if (s === 'arc') {
    const t = n > 1 ? i / (n - 1) : 0.5
    return { transform: `translateY(${Math.round(-Math.sin(t * Math.PI) * 14)}px)` }
  }
  if (s === 'stairs') return { transform: `translateY(${Math.round((n - 1 - i) * 8 - 24)}px)` }
  return undefined
}

// 粒子：固定伪随机位置
const particles = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 97.13 + n * 13.7) + 1) / 2) % 1
  return {
    left: `${Math.round(r(1) * 100)}%`,
    top: `${Math.round(r(2) * 100)}%`,
    animationDelay: `${(r(3) * 12).toFixed(1)}s`,
    animationDuration: `${(9 + r(4) * 10).toFixed(1)}s`,
    opacity: (0.35 + r(5) * 0.6).toFixed(2),
    scale: (0.6 + r(6) * 0.9).toFixed(2)
  }
})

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
.sky {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      120% 70% at 50% 18%,
      color-mix(in srgb, var(--rg-accent) 18%, transparent),
      transparent 60%
    ),
    linear-gradient(180deg, var(--rg-sky1), var(--rg-sky2) 78%);
}
.atmos {
  position: absolute;
  pointer-events: none;
}
/* 雾带拉满舞台宽度、压低高度并羽化，像贴地的雾 */
.atmos--fog {
  height: 200px;
  filter: blur(2px);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
}
.atmos--brazier {
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.5));
}
.decor {
  position: absolute;
  pointer-events: none;
  filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.45));
}
/* 1.6.71：主图是方形原画，四边羽化融进背景，不露出矩形边框 */
.decor.is-main {
  -webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%);
  mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%);
  filter: none;
}
.shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(90% 80% at 50% 45%, transparent 55%, rgba(0, 0, 0, 0.55)),
    linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.35),
      transparent 14%,
      transparent 80%,
      rgba(0, 0, 0, 0.55)
    );
  z-index: 2;
}

/* ===== 粒子 ===== */
.particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}
.particles i {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rg-accent);
  transform: scale(var(--s));
  animation: drift linear infinite;
}
@keyframes drift {
  from {
    translate: 0 -40px;
  }
  to {
    translate: 60px 820px;
  }
}
@keyframes rise {
  from {
    translate: 0 40px;
  }
  to {
    translate: -30px -820px;
  }
}
@keyframes twinkle {
  0%,
  100% {
    opacity: 0.15;
  }
  50% {
    opacity: 1;
  }
}
.p-petals i {
  width: 9px;
  height: 6px;
  border-radius: 60% 0;
  background: var(--rg-accent2);
}
.p-snow i {
  background: #fff;
  width: 5px;
  height: 5px;
}
.p-sand i {
  background: #f5d38a;
  width: 3px;
  height: 3px;
  animation-name: drift;
}
.p-embers i,
.p-sparks i {
  width: 3px;
  height: 3px;
  box-shadow: 0 0 6px var(--rg-accent);
  animation-name: rise;
}
.p-sparks i {
  background: var(--rg-accent2);
}
.p-smog i,
.p-mist i {
  width: 90px;
  height: 40px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--rg-accent) 25%, transparent);
  filter: blur(14px);
  animation-name: rise;
}
.p-rain i {
  width: 1px;
  height: 18px;
  border-radius: 0;
  background: rgba(200, 230, 255, 0.5);
}
.p-stars i,
.p-motes i,
.p-fireflies i {
  width: 3px;
  height: 3px;
  background: #fff;
  box-shadow: 0 0 8px var(--rg-accent2);
  animation-name: twinkle;
}
.p-motes i {
  background: var(--rg-accent);
}
.p-fireflies i {
  background: #fff3a0;
}
.p-void i {
  width: 5px;
  height: 5px;
  background: var(--rg-accent2);
  box-shadow: 0 0 10px var(--rg-accent);
  animation-name: rise;
}
.p-leaves i {
  width: 10px;
  height: 5px;
  border-radius: 0 60%;
  background: var(--rg-accent);
}

/* ===== 面板材质 ===== */
.slot {
  position: absolute;
  z-index: 3;
  box-sizing: border-box;
}
.panel {
  position: absolute;
  z-index: 3;
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 6px;
  background: var(--rg-panel);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 45%, transparent);
  box-shadow:
    inset 0 0 0 1px rgba(0, 0, 0, 0.5),
    inset 0 1px 0 color-mix(in srgb, var(--rg-accent2) 30%, transparent),
    0 12px 30px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(6px);
}
.panel::before,
.panel::after {
  content: '';
  position: absolute;
  width: 30px;
  height: 30px;
  background: var(--rg-corner) center / contain no-repeat;
  pointer-events: none;
}
.panel::before {
  left: -8px;
  top: -8px;
}
.panel::after {
  right: -8px;
  bottom: -8px;
  transform: rotate(180deg);
}
.m-iron .panel {
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 6px),
    var(--rg-panel);
  border-radius: 2px;
}
.m-jade .panel,
.m-temple .panel {
  border-radius: 12px;
}
.m-ice .panel {
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.08), transparent 40%), var(--rg-panel);
}
.m-sandstone .panel {
  background: linear-gradient(180deg, rgba(255, 220, 160, 0.08), transparent), var(--rg-panel);
  border-radius: 3px;
}
.m-brass .panel {
  border-radius: 10px;
  border-width: 2px;
}
.m-rust .panel {
  border-radius: 0;
  border-style: dashed;
}
.m-wood .panel {
  background:
    repeating-linear-gradient(0deg, rgba(255, 220, 170, 0.035) 0 2px, transparent 2px 9px),
    var(--rg-panel);
}
.m-marble .panel {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.07), transparent 50%), var(--rg-panel);
  border-radius: 14px 14px 4px 4px;
}
.m-tomb .panel {
  border-radius: 40px 40px 4px 4px;
}
.m-astral .panel {
  border-radius: 16px;
  box-shadow:
    0 0 24px color-mix(in srgb, var(--rg-accent) 25%, transparent),
    inset 0 0 0 1px rgba(0, 0, 0, 0.4);
}
.m-chitin .panel {
  border-radius: 22px 6px 22px 6px;
}
.m-meadow .panel {
  border-radius: 18px;
}

.hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--rg-accent2);
  margin-bottom: 8px;
}
.hd__link {
  font-size: 11px;
  font-weight: 500;
  color: var(--rg-ink);
  opacity: 0.7;
  background: none;
  border: 0;
  cursor: pointer;
}
.hd__link:hover {
  opacity: 1;
  color: var(--rg-accent);
}
.empty {
  font-size: 12px;
  opacity: 0.6;
}
.good {
  color: #6be39a;
}
.bad {
  color: #ff7b7b;
}

/* ===== 顶部 ===== */
.top {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 10px;
  height: 56px;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  z-index: 6;
}
.who {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 6px;
  min-width: 250px;
}
.who__avatar {
  position: relative;
  width: 44px;
  height: 44px;
  flex: none;
}
.who__icon {
  width: 44px;
  height: 44px;
  border: 1px solid var(--rg-accent2);
  display: block;
  object-fit: cover;
}
.who__icon--empty {
  background: rgba(255, 255, 255, 0.08);
}
.who__lv {
  position: absolute;
  left: 50%;
  bottom: -7px;
  transform: translateX(-50%);
  font-size: 10px;
  padding: 0 5px;
  background: #0b0b0e;
  border: 1px solid var(--rg-accent2);
  color: var(--rg-accent2);
}
.who__name {
  font-size: 15px;
  font-weight: 700;
}
.who__name small {
  margin-left: 4px;
  opacity: 0.6;
  font-weight: 400;
}
.who__status {
  position: relative;
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 3px;
  font-size: 12px;
}
.who__hint {
  font-size: 12px;
  opacity: 0.7;
}
.avail,
.sig {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--rg-ink);
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 10px;
  cursor: pointer;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 4px;
  background: #888;
}
.is-ok .dot,
.dot.is-ok {
  background: #4ade80;
}
.is-warn .dot,
.dot.is-warn {
  background: #fbbf24;
}
.is-bad .dot,
.dot.is-bad {
  background: #f87171;
}
.is-dim .dot,
.dot.is-dim {
  background: #93c5fd;
}
.pop {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 220px;
  padding: 8px;
  background: rgba(10, 10, 14, 0.96);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  border-radius: 6px;
  z-index: 20;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
}
.pop__title {
  font-size: 11px;
  opacity: 0.6;
  margin: 4px 4px;
}
.pop__item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--rg-ink);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.pop__item:hover,
.pop__item.is-on {
  background: color-mix(in srgb, var(--rg-accent) 22%, transparent);
}
.pop__msg {
  display: flex;
  gap: 4px;
}
.pop__msg input {
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: var(--rg-ink);
  font-size: 12px;
  padding: 3px 6px;
}
.pop__msg button {
  border: 0;
  background: var(--rg-accent);
  color: #111;
  font-size: 12px;
  padding: 0 8px;
  cursor: pointer;
}
.pop--region {
  left: auto;
  right: 0;
  width: 260px;
}
.pop__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  margin-top: 4px;
}
.region {
  position: relative;
  margin-left: auto;
}
.region__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 4px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 40%, transparent);
  border-radius: 24px;
  color: var(--rg-ink);
  cursor: pointer;
  font-size: 11px;
}
.region__crest {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.region__txt {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.25;
}
.region__txt b {
  font-size: 14px;
  letter-spacing: 0.12em;
  color: var(--rg-accent2);
}
.region__txt small {
  opacity: 0.65;
}
.top__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}
.toggles {
  display: flex;
  gap: 14px;
}
.tg {
  display: flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: 0;
  color: var(--rg-ink);
  font-size: 12px;
  cursor: pointer;
}
.tg__t {
  width: 28px;
  height: 15px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.18);
  position: relative;
  transition: background 0.2s;
}
.tg__t::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #ddd;
  transition: left 0.2s;
}
.tg.is-on .tg__t {
  background: var(--rg-accent);
}
.tg.is-on .tg__t::after {
  left: 15px;
  background: #fff;
}
.sysline {
  display: flex;
  gap: 10px;
  font-size: 10px;
  opacity: 0.7;
}
.sysline .gold {
  color: var(--rg-accent2);
}
.sysline .teal {
  color: var(--rg-accent);
}
.sysline .bad {
  color: #ff7b7b;
}
.sysline__voice {
  background: none;
  border: 0;
  color: inherit;
  font-size: 10px;
  cursor: pointer;
  padding: 0;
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

/* ===== 战绩 ===== */
.rec {
  display: flex;
  gap: 12px;
  align-items: center;
}
.record.is-v .rec {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.rec__big {
  font-size: 40px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}
.rec__big i {
  font-style: normal;
  font-size: 18px;
  margin-left: 2px;
}
.rec__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 12px;
  margin: 0;
  flex: 1;
}
.rec__stats dt {
  font-size: 10px;
  opacity: 0.6;
}
.rec__stats dd {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 3px;
  margin-top: 10px;
}
.record.is-v .tiles {
  grid-template-columns: repeat(5, 1fr);
}
.tile {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-bottom: 2px solid #6be39a;
}
.tile.l {
  border-bottom-color: #ff7b7b;
}
.tile__img {
  width: 100%;
  height: 100%;
  display: block;
}
.tile.l .tile__img {
  filter: grayscale(0.6) brightness(0.8);
}

/* ===== 皮肤展示位 ===== */
.show {
  position: absolute;
  inset: 0;
  display: flex;
  gap: 8px;
  padding: 8px;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--rg-panel) 70%, transparent);
  border: 2px solid color-mix(in srgb, var(--rg-accent2) 70%, transparent);
  box-shadow:
    inset 0 0 30px rgba(0, 0, 0, 0.7),
    0 0 26px color-mix(in srgb, var(--rg-accent) 30%, transparent),
    0 16px 34px rgba(0, 0, 0, 0.55);
}
.skins.is-v .show {
  flex-direction: column;
}
.show::before,
.show::after {
  content: '';
  position: absolute;
  width: 40px;
  height: 40px;
  background: var(--rg-corner) center / contain no-repeat;
  z-index: 2;
}
.show::before {
  left: -12px;
  top: -12px;
}
.show::after {
  right: -12px;
  bottom: -12px;
  transform: rotate(180deg);
}
.m-jade .show,
.m-meadow .show,
.m-astral .show {
  border-radius: 14px;
  --show-r: 14px;
}
.m-tomb .show,
.m-marble .show {
  --show-r: 20px;
}
.m-chitin .show {
  --show-r: 18px;
}
.m-tomb .show,
.m-marble .show {
  border-radius: 56px 56px 8px 8px;
}
.m-chitin .show {
  border-radius: 28px 10px 28px 10px;
}
.show__main {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  /* 1.6.71：内框圆角比外框小一圈，避免异形外框把原画和文字裁掉 */
  border-radius: max(4px, calc(var(--show-r, 6px) - 6px));
}
.show__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 22%;
  display: block;
}
.show__cap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 18px 14px 10px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.85));
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.show__cap small {
  width: 100%;
  font-size: 10px;
  letter-spacing: 0.15em;
  color: var(--rg-accent2);
}
.show__cap b {
  font-size: 15px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.show__cap em {
  font-style: normal;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--rg-accent);
  color: #111;
}
.show__thumbs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 26%;
}
.skins.is-v .show__thumbs {
  flex-direction: row;
  width: auto;
  height: 24%;
}
.show__thumb {
  flex: 1;
  padding: 0;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 50%, transparent);
  background: #000;
  cursor: pointer;
  border-radius: 4px;
}
.show__thumb:hover {
  border-color: var(--rg-accent);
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
.module.is-h .mod__value {
  grid-row: span 2;
  align-self: center;
}
.mod__title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--rg-accent2);
}
.mod__value {
  font-size: 22px;
  font-weight: 800;
  color: var(--rg-accent);
  text-shadow: 0 0 12px color-mix(in srgb, var(--rg-accent) 50%, transparent);
}
.mod__sub {
  font-size: 11px;
  opacity: 0.75;
}
.mod__bar,
.mod__items em {
  display: block;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.mod__bar u,
.mod__items u {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--rg-accent2), var(--rg-accent));
}
.mod__seg {
  display: flex;
  gap: 4px;
}
.mod__seg i {
  flex: 1;
  height: 7px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
}
.mod__seg i.is-on {
  background: var(--rg-accent);
  box-shadow: 0 0 8px var(--rg-accent);
}
.mod__items {
  display: flex;
  gap: 10px;
}
.mod__items span {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
}
.mod__items i {
  font-style: normal;
  opacity: 0.65;
}

/* ===== 模式令牌 ===== */
.modes {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.token {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: none;
  border: 0;
  color: var(--rg-ink);
  cursor: pointer;
  padding: 0;
  transition: transform 0.2s;
}
.token:disabled {
  cursor: default;
  opacity: 0.55;
}
.token__face {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background:
    radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.25), transparent 50%),
    color-mix(in srgb, var(--rg-panel) 90%, var(--rg-accent2));
  border: 2px solid color-mix(in srgb, var(--rg-accent2) 60%, transparent);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.5);
  transition:
    box-shadow 0.2s,
    border-color 0.2s;
}
.token__face img {
  width: 30px;
  height: 30px;
  object-fit: contain;
  opacity: 0.85;
}
.token small {
  font-size: 12px;
  font-weight: 600;
  text-shadow: 0 1px 4px #000;
}
.token.is-on .token__face {
  border-color: var(--rg-accent);
  box-shadow:
    0 0 18px var(--rg-accent),
    0 6px 14px rgba(0, 0, 0, 0.5);
}
.token.is-on img {
  opacity: 1;
}
.token:not(:disabled):hover .token__face {
  border-color: var(--rg-accent);
}
.m-sandstone .token__face,
.m-wood .token__face {
  background:
    radial-gradient(circle at 35% 30%, #fff6, transparent 55%),
    linear-gradient(135deg, #e7b94a, #8a5a14);
}
.m-rust .token__face,
.m-brass .token__face {
  border-radius: 12px;
}
.m-marble .token__face {
  border-radius: 8px 8px 50% 50%;
}
.m-chitin .token__face {
  border-radius: 50% 50% 46% 46% / 60% 60% 40% 40%;
}

/* ===== 匹配之门 ===== */
.gate {
  z-index: 3;
}
.gate__arch {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.6));
  z-index: 1;
}
.gate__portal {
  position: absolute;
  left: 50%;
  top: 56%;
  width: 46%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  z-index: 2;
  mix-blend-mode: screen;
  pointer-events: none;
}
.gate__ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}
.gate__track {
  fill: none;
  stroke: rgba(255, 255, 255, 0.1);
  stroke-width: 3;
}
.gate__fill {
  fill: none;
  stroke: var(--rg-accent);
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 282.7;
  filter: drop-shadow(0 0 4px var(--rg-accent));
  transition: stroke-dashoffset 1s linear;
}
.gate__swirl {
  position: absolute;
  inset: 9%;
  border-radius: 50%;
  background:
    conic-gradient(
      from 0deg,
      transparent,
      color-mix(in srgb, var(--rg-accent) 70%, transparent),
      transparent 40%,
      color-mix(in srgb, var(--rg-accent2) 40%, transparent),
      transparent 75%
    ),
    radial-gradient(circle, color-mix(in srgb, var(--rg-accent) 40%, transparent), transparent 70%);
  filter: blur(3px);
  opacity: 0.35;
  animation: spin 14s linear infinite;
}
.gate.is-live .gate__swirl {
  opacity: 0.95;
  animation-duration: 4s;
}
.gate.is-off .gate__swirl {
  opacity: 0.15;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.gate__hit {
  position: absolute;
  left: 50%;
  top: 56%;
  width: 40%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  z-index: 4;
  border: 0;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 0, 0, 0.28), transparent 70%);
  color: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  text-shadow:
    0 0 12px var(--rg-accent),
    0 2px 6px rgba(0, 0, 0, 0.9);
  transition:
    transform 0.2s,
    box-shadow 0.3s,
    background 0.3s;
}
.gate__hit b {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.22em;
  padding-left: 0.22em;
  white-space: nowrap;
}
/* 1.6.75：四个字以上缩小，不再折成两行 */
.gate__hit b.is-long {
  font-size: 17px;
  letter-spacing: 0.08em;
  padding-left: 0.08em;
}
.gate__hit small {
  max-width: 86%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  opacity: 0.85;
  letter-spacing: 0.05em;
}
.gate__hit:hover:not(:disabled) {
  transform: translate(-50%, -50%) scale(1.04);
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--rg-accent) 30%, transparent),
    transparent 70%
  );
  box-shadow: 0 0 40px color-mix(in srgb, var(--rg-accent) 55%, transparent);
}
.gate__hit:active:not(:disabled) {
  transform: translate(-50%, -50%) scale(0.98);
}
.gate__hit:disabled {
  cursor: default;
  opacity: 0.6;
}
.gate:has(.gate__hit:hover:not(:disabled)) .gate__swirl {
  opacity: 1;
  animation-duration: 3s;
}
.gate__plate {
  position: absolute;
  left: 50%;
  top: 6%;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 170px;
  padding: 6px 16px;
  background: color-mix(in srgb, var(--rg-panel) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 55%, transparent);
  border-radius: 4px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
}
.gate__timer,
.gate__title {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 0.06em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.gate__title {
  font-size: 22px;
}
.gate__label {
  font-size: 12px;
  color: var(--rg-accent2);
}
.gate__sub {
  font-size: 11px;
  opacity: 0.7;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== TOP 5 ===== */
.top5__hd {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--rg-accent2);
  text-shadow: 0 1px 4px #000;
  margin-bottom: 4px;
}
.top5__row {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.top5.is-v .top5__row {
  flex-wrap: wrap;
}
.flag {
  position: relative;
  flex: 1;
  max-width: 64px;
  height: 84px;
  padding: 10px 0 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: 0;
  background: var(--flag) center top / 100% 100% no-repeat;
  color: var(--rg-ink);
  cursor: pointer;
  filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.5));
}
.flag__icon {
  width: 36px;
  height: 36px;
  border: 1px solid var(--rg-accent2);
}
.flag b {
  font-size: 14px;
  text-shadow: 0 1px 4px #000;
}
.flag:hover .flag__icon {
  border-color: var(--rg-accent);
  box-shadow: 0 0 10px var(--rg-accent);
}

/* ===== 播报 ===== */
.log__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  overflow: hidden;
}
.log__list li {
  display: flex;
  gap: 6px;
  white-space: nowrap;
}
.log__list time {
  opacity: 0.55;
  font-variant-numeric: tabular-nums;
}
.log__tag {
  color: var(--rg-accent2);
}
.log__list .is-ok .log__tag {
  color: #6be39a;
}
.log__list .is-warn .log__tag,
.log__list .is-bad .log__tag {
  color: #ff9b7b;
}
.log__txt {
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== 好友 ===== */
.friends .hd {
  text-shadow: 0 1px 4px #000;
}
.fr__list {
  display: flex;
  gap: 8px;
  overflow: hidden;
}
.friends.is-list .fr__list {
  flex-direction: column;
  gap: 6px;
}
.friends.is-grid .fr__list {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.fr {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  background: var(--rg-panel);
  border: 1px solid color-mix(in srgb, var(--rg-accent2) 40%, transparent);
  border-radius: 8px;
  box-shadow: 0 0 14px color-mix(in srgb, var(--rg-accent) 18%, transparent);
}
.friends.is-list .fr,
.friends.is-grid .fr {
  flex-direction: row;
  padding: 5px 8px;
}
.m-tomb .fr,
.m-meadow .fr,
.m-astral .fr,
.m-ice .fr {
  border-radius: 40px 40px 10px 10px;
}
.friends.is-list .fr,
.friends.is-grid .fr {
  border-radius: 8px;
}
.fr__face {
  width: 38px;
  height: 38px;
  flex: none;
  background: rgba(255, 255, 255, 0.08);
}
.fr__icon {
  width: 100%;
  height: 100%;
  display: block;
}
.fr__txt {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  text-align: center;
}
.friends.is-list .fr__txt,
.friends.is-grid .fr__txt {
  align-items: flex-start;
}
.fr__txt b {
  font-size: 12px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fr__txt small {
  font-size: 10px;
}
.fr__txt .is-ok {
  color: #6be39a;
}
.fr__txt .is-warn {
  color: var(--rg-accent2);
}
.fr__txt .is-off {
  opacity: 0.6;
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
.strip__seal {
  height: 120%;
  max-height: 60px;
  object-fit: contain;
  flex: none;
}
.strip__head {
  color: var(--rg-accent2);
  letter-spacing: 0.1em;
}
.strip__title {
  font-weight: 700;
  font-size: 15px;
  letter-spacing: 0.15em;
}
.strip__text {
  opacity: 0.8;
  overflow: hidden;
  text-overflow: ellipsis;
}
.strip__ver {
  margin-left: auto;
  font-size: 10px;
  opacity: 0.5;
}
</style>
