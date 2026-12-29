<template>
  <!--
    1.6.82 未连接首页（设计稿 redesign/home-1682/v4-off）：横幅（金框 + 臻彩轮播 + 左侧操作区）
    + 四个面板（版本资讯 / 大乱斗本版前五 / 云顶强势阵容 / 大乱斗英雄调整），全部读本地缓存，离线可看。
    宽 ≤1000 时面板 2×2、整页滚动。
  -->
  <section class="dh" :style="imgVars" aria-label="未连接客户端">
    <div class="dh__stage">
      <div class="hero">
        <div class="hero__art"><MythicCarousel /></div>
        <div class="hero__frame" aria-hidden="true" />
        <div class="hero__orn" aria-hidden="true" />
        <div class="hero__left">
          <div class="st" :title="hintTitle">
            <img :src="icons.status" alt="" />{{ statusText }}
          </div>
          <h1 class="h1">召唤师，欢迎回来</h1>
          <p class="h2">启动后自动连接，连上即可一键建房</p>
          <button
            type="button"
            class="btnp"
            :disabled="wegameLaunching"
            v-tip="'打开 WeGame（已经开着会切到已有窗口）'"
            @click="launchWeGame"
          >
            {{ wegameLaunching ? '启动中…' : '启动 WeGame' }}
          </button>
          <div class="row2">
            <button
              type="button"
              class="btns"
              :disabled="lolLaunching"
              v-tip="'启动英雄联盟客户端，登录后自动连接'"
              @click="launchLol"
            >
              {{ lolLaunching ? '启动中…' : '启动英雄联盟' }}
            </button>
            <button
              type="button"
              class="btns"
              :disabled="wegameLaunching"
              v-tip="'打开 WeGame 启动云顶之弈独立客户端'"
              @click="launchTft"
            >
              启动云顶之弈
            </button>
          </div>
          <div class="hint">
            <span class="hint__t" :title="hintTitle">{{ hint }}</span>
            <span class="hint__sep">·</span>
            <button
              type="button"
              class="hint__btn"
              :disabled="rescanning"
              v-tip="'立即重新查找英雄联盟和云顶客户端（平时每隔几秒会自动找）'"
              @click="rescan"
            >
              {{ rescanning ? '扫描中…' : '重新扫描' }}
            </button>
            <template v-if="as.isWindows && !as.isElevated">
              <span class="hint__sep">·</span>
              <button
                type="button"
                class="hint__btn is-warn"
                v-tip="'连接客户端、全局快捷键等需要管理员权限。点击以管理员身份重新启动'"
                @click="app.relaunchAsAdministrator()"
              >
                以管理员身份重启
              </button>
            </template>
          </div>
        </div>
      </div>

      <div class="grid">
        <!-- 版本资讯 -->
        <div class="p">
          <div class="ph">
            <img :src="icons.news" alt="" /><b>版本资讯</b><span :title="newsNote">{{ newsNote }}</span>
          </div>
          <template v-if="newsHead || newsLines.length">
            <button
              v-if="newsHead"
              type="button"
              class="news"
              :title="newsHead.title"
              @click="openNews(newsHead.url)"
            >
              <span
                class="news__im"
                :style="newsHead.cover ? { backgroundImage: `url(${newsHead.cover})` } : undefined"
              />
              <span class="news__fr" />
              <b class="news__t">{{ newsHead.title }}</b>
            </button>
            <div v-for="l in newsLines" :key="l" class="li" :title="l">{{ l }}</div>
          </template>
          <div v-else class="empty">
            <img :src="emptyUrl" alt="" /><span>{{ newsLoading ? '资讯读取中…' : '暂无资讯缓存' }}</span>
          </div>
        </div>

        <!-- 大乱斗 · 本版前五 -->
        <div class="p">
          <div class="ph">
            <img :src="icons.top5" alt="" /><b>大乱斗 · 本版前五</b><span>{{ aramNote }}</span>
          </div>
          <template v-if="top.length">
            <button
              v-for="r in top"
              :key="r.id"
              type="button"
              class="row is-btn"
              :title="`${champName(r.id)} · 胜率 ${pct(r.winRate)}`"
              @click="openChampion(r.id)"
            >
              <span class="tier">{{ tierLetter(r.tier) }}</span>
              <ChampionIcon class="ava" round :champion-id="r.id" />
              <b class="row__n">{{ champName(r.id) }}</b>
              <s class="row__v">{{ pct(r.winRate) }}</s>
            </button>
          </template>
          <div v-else class="empty">
            <img :src="emptyUrl" alt="" /><span>榜单还没有缓存，联网后自动获取</span>
          </div>
        </div>

        <!-- 云顶 · 强势阵容 -->
        <div class="p">
          <div class="ph">
            <img :src="icons.tft" alt="" /><b>云顶 · 强势阵容</b><span>{{ tftNote }}</span>
          </div>
          <template v-if="tftTop.length">
            <button
              v-for="l in tftTop"
              :key="l.key"
              type="button"
              class="row is-btn"
              :title="l.name"
              @click="router.replace({ name: 'tft' }); browseOffline()"
            >
              <span class="tier">{{ l.tier }}</span>
              <b class="row__n">{{ l.name }}</b>
              <span class="chips">
                <img v-for="c in l.avatars" :key="c.heroId" :src="c.image" :title="c.name" alt="" />
              </span>
            </button>
          </template>
          <div v-else class="empty">
            <img :src="emptyUrl" alt="" /><span>阵容还没有缓存，联网后自动获取</span>
          </div>
        </div>

        <!-- 大乱斗 · 英雄调整（本周免费英雄没有离线数据源，换成版本改动） -->
        <div class="p">
          <div class="ph">
            <img :src="icons.free" alt="" /><b>大乱斗 · 英雄调整</b><span>{{ changeNote }}</span>
          </div>
          <div v-if="changes.length" class="free">
            <button
              v-for="c in changes"
              :key="c.id"
              type="button"
              class="free__c"
              :title="`${champName(c.id)} · ${c.tag}${c.line ? `：${c.line}` : ''}`"
              @click="openChampion(c.id)"
            >
              <ChampionIcon class="free__img" :champion-id="c.id" />
              <span class="free__n">{{ champName(c.id) }}</span>
              <i class="free__tag" :class="tagClass(c.tag)">{{ c.tag }}</i>
            </button>
          </div>
          <div v-else class="empty">
            <img :src="emptyUrl" alt="" /><span>暂无本版大乱斗改动缓存</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { toast } from '@renderer-shared/components/haru-hints/toast'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { ClientInstallationRenderer } from '@renderer-shared/shards/client-installation'
import { useClientInstallationStore } from '@renderer-shared/shards/client-installation/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LEAGUE_CLIENT_UX_MAIN_NAMESPACE } from '@renderer-shared/shards/league-client-ux/context'
import { useLeagueClientUxStore } from '@renderer-shared/shards/league-client-ux/store'
import { buildBoardRows, lowSampleThreshold, topPicks } from '@shared/haru/aram-hero-board'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'

import bannerOrn from '@main-window/assets/home/banner-ornament.webp'
import btnpDisabled from '@main-window/assets/home/btn-primary-disabled.webp'
import btnpHover from '@main-window/assets/home/btn-primary-hover.webp'
import btnpNormal from '@main-window/assets/home/btn-primary-normal.webp'
import btnpPressed from '@main-window/assets/home/btn-primary-pressed.webp'
import btnsDisabled from '@main-window/assets/home/btn-secondary-disabled.webp'
import btnsHover from '@main-window/assets/home/btn-secondary-hover.webp'
import btnsNormal from '@main-window/assets/home/btn-secondary-normal.webp'
import btnsPressed from '@main-window/assets/home/btn-secondary-pressed.webp'
import frameBanner from '@main-window/assets/home/frame-banner-plain.webp'
import frameNews from '@main-window/assets/home/frame-news-image.webp'
import framePanel from '@main-window/assets/home/frame-panel.webp'
import iconFree from '@main-window/assets/home/icon-free.webp'
import iconNews from '@main-window/assets/home/icon-news.webp'
import iconStatus from '@main-window/assets/home/icon-status.webp'
import iconTft from '@main-window/assets/home/icon-tft.webp'
import iconTop5 from '@main-window/assets/home/icon-top5.webp'
import emptyUrl from '@main-window/assets/home/panel-empty.webp'
import { useHaruNews } from '@main-window/composables/useHaruNews'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { useWeGame } from '@main-window/composables/useWeGame'
import { useMainWindowAppContext } from '@main-window/context'
import { useTftData } from '@main-window/views/tft/use-tft-data'
import { useTftMeta } from '@main-window/views/tft/use-tft-meta'

import MythicCarousel from './MythicCarousel.vue'
import { homeChampionChanges, homeTierLetter, lcuCardState, tftCardState } from './disconnected-home'
import { browseOffline } from './use-disconnected-home'

const { openSettingsModal } = useMainWindowAppContext()
const ipc = useInstance(AkariIpcRenderer)
const app = useInstance(AppCommonRenderer)
const lc = useInstance(LeagueClientRenderer)
const ci = useInstance(ClientInstallationRenderer)
const cis = useClientInstallationStore()
const as = useAppCommonStore()
const lcs = useLeagueClientStore()
const lcuxs = useLeagueClientUxStore()
const router = useRouter()

const icons = { status: iconStatus, news: iconNews, top5: iconTop5, tft: iconTft, free: iconFree }
const css = (u: string) => `url(${u})`
const imgVars = {
  '--f-banner': css(frameBanner),
  '--f-orn': css(bannerOrn),
  '--f-panel': css(framePanel),
  '--f-news': css(frameNews),
  '--bp-n': css(btnpNormal),
  '--bp-h': css(btnpHover),
  '--bp-p': css(btnpPressed),
  '--bp-d': css(btnpDisabled),
  '--bs-n': css(btnsNormal),
  '--bs-h': css(btnsHover),
  '--bs-p': css(btnsPressed),
  '--bs-d': css(btnsDisabled)
}

// ===== 两个客户端状态 =====
const { status: tftStatus, known: tftKnown, refresh: refreshTft } = useTftClientStatus()
const lcu = computed(() =>
  lcuCardState({
    connected: lcs.isConnected,
    connecting: !!lcs.isInConnectionLoop,
    launched: lcuxs.launchedClients.length
  })
)
const tft = computed(() => tftCardState(tftStatus.value, tftKnown.value))
const statusText = computed(() =>
  lcu.value.tone === 'warn' ? `英雄联盟 · ${lcu.value.text}` : '待命 · 未连接客户端'
)
const hint = computed(() =>
  lcuxs.launchedClients.length || tftStatus.value?.processRunning
    ? '已发现客户端 · 等待连接'
    : '未检测到客户端'
)
const hintTitle = computed(() => `英雄联盟：${lcu.value.text}\n云顶之弈：${tft.value.text}`)

// ===== 启动（沿用 1.6.81 逻辑） =====
const { launch: launchWeGame, launching: wegameLaunching } = useWeGame({
  onNotFound: () => openSettingsModal('general.wegamePath')
})

/** 英雄联盟：有 WeGame 版启动器走 WeGame，其次 TCLS，再次拳头客户端；都没找到就打开 WeGame */
const lolLaunching = ref(false)
const launchLol = async () => {
  if (lolLaunching.value) return
  if (lcuxs.launchedClients.length) {
    toast({ kind: 'info', key: 'lol', title: '英雄联盟已经开着', sub: '登录后会自动连接' })
    return
  }
  lolLaunching.value = true
  try {
    if (cis.weGameLauncherExecutablePath) await ci.launchWeGameLeagueOfLegends()
    else if (cis.tclsExecutablePath) await ci.launchTencentTcls()
    else if (cis.officialRiotClientExecutablePath) await ci.launchDefaultRiotClient()
    else {
      await launchWeGame()
      return
    }
    toast({ kind: 'success', key: 'lol', title: '正在启动英雄联盟', sub: '登录后 Haru 会自动连接' })
  } catch (e: any) {
    toast({
      kind: 'error',
      key: 'lol',
      title: '英雄联盟启动失败',
      sub: String(e?.message ?? e).slice(0, 80)
    })
  } finally {
    setTimeout(() => (lolLaunching.value = false), 1500)
  }
}

/** 云顶之弈：独立客户端在 WeGame 里启动，这里打开 WeGame 并提示去点云顶之弈 */
const launchTft = async () => {
  if (tftStatus.value?.processRunning) {
    toast({ kind: 'info', key: 'tft', title: '云顶之弈已经开着', sub: '进入对局后会自动识别' })
    return
  }
  await launchWeGame()
  toast({
    kind: 'info',
    key: 'tft-hint',
    title: '在 WeGame 里点「云顶之弈」',
    sub: '也可以从英雄联盟客户端进入云顶'
  })
}

// ===== 重新扫描 =====
const rescanning = ref(false)
const rescan = async () => {
  if (rescanning.value) return
  rescanning.value = true
  try {
    await Promise.allSettled([
      ipc.call(LEAGUE_CLIENT_UX_MAIN_NAMESPACE, 'update'),
      ipc.call(TFT_CLIENT_NAMESPACE, 'rescan')
    ])
    await refreshTft()
    const list = lcuxs.launchedClients
    if (!lcs.isConnected && !lcs.isInConnectionLoop && list.length === 1) {
      lc.connect({ ...list[0], force: true } as any)
      toast({ kind: 'info', key: 'rescan', title: '找到英雄联盟客户端，正在连接…' })
    } else if (list.length > 1 && !lcs.isConnected) {
      toast({
        kind: 'info',
        key: 'rescan',
        title: '开着多个英雄联盟客户端',
        sub: '到「我的」底部的连接状态里选一个连接'
      })
    } else if (!list.length && !tftStatus.value?.clientActive) {
      toast({
        kind: 'info',
        key: 'rescan',
        title: '还没找到游戏客户端',
        sub: '打开游戏后会自动连接，不用一直点'
      })
    }
  } finally {
    setTimeout(() => (rescanning.value = false), 600)
  }
}

// ===== 面板：版本资讯（官网公告缓存） =====
const { patchNotes, activities, patchLoading, activitiesLoading, loadPatchNotes, loadActivities } =
  useHaruNews()
const newsLoading = computed(() => patchLoading.value || activitiesLoading.value)
const newsHead = computed(() => activities.value?.items?.[0] ?? null)
const newsLines = computed(() => {
  const acts = (activities.value?.items ?? []).slice(1, 4).map((a) => a.title)
  if (acts.length >= 3) return acts
  const p = patchNotes.value?.patches?.[0]
  const extra = (p?.groups ?? []).flatMap((g) => g.entries.map((e) => `${e.name} ${e.tag ?? ''}`.trim()))
  return [...acts, ...extra].slice(0, 3)
})
const newsNote = computed(() => patchNotes.value?.patches?.[0]?.version ?? '离线缓存')
const openNews = (url: string) => void ipc.call(HARU_NEWS_NAMESPACE, 'openExternal', url).catch(() => {})

// ===== 面板：大乱斗本版前五（国服榜，主进程磁盘缓存） =====
const heroRank = shallowRef<AramHeroRank | null>(null)
const top = computed(() => {
  const rows = buildBoardRows('tencent', [], heroRank.value?.heroes ?? []).rows
  return topPicks(rows, lowSampleThreshold(rows.map((r) => r.pickRate)), 5)
})
const aramNote = computed(() => (heroRank.value ? '国服' : '离线缓存'))
const champName = (id: number) => lcs.gameData.championName(id) || `#${id}`
const pct = (r: number | null | undefined) => (typeof r === 'number' ? `${(r * 100).toFixed(1)}%` : '-')
const tierLetter = homeTierLetter
const openChampion = (id: number) => {
  browseOffline()
  void router.replace({ name: 'aram', query: { champion: String(id) } })
}

// ===== 面板：云顶强势阵容（掌盟高分段缓存） =====
const { metaLineups, result: tftResult } = useTftMeta()
const { chessById } = useTftData()
const tftTop = computed(() =>
  metaLineups.value.slice(0, 4).map((l) => {
    const ids = [l.meta.carryHeroId, ...l.coreHeroIds, ...l.heroes.map((h) => h.heroId)]
    const avatars = [...new Set(ids)]
      .map((id) => chessById.value.get(id))
      .filter((c): c is NonNullable<typeof c> => !!c?.image)
      .slice(0, 3)
    return { key: l.meta.carryHeroId + l.name, name: l.name, tier: l.meta.tier, avatars }
  })
)
const tftNote = computed(() => tftResult.value?.period || '离线缓存')

// ===== 面板：大乱斗英雄调整（最新版本公告缓存） =====
const changes = computed(() => homeChampionChanges(patchNotes.value?.patches?.[0] ?? null, 8))
const changeNote = computed(() => patchNotes.value?.patches?.[0]?.version ?? '离线缓存')
const tagClass = (t: string) => (t === '增强' ? 'is-up' : t === '削弱' ? 'is-down' : '')

onMounted(() => {
  void loadPatchNotes()
  void loadActivities()
  void ipc
    .call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
    .then((r) => {
      if (r?.heroes.length) heroRank.value = r
    })
    .catch(() => {})
})
</script>

<style scoped>
.dh {
  height: 100%;
  min-height: 0;
  overflow: hidden auto;
  color: #f0e6d2;
  background: radial-gradient(ellipse at 70% 0%, #0a1e32 0, #010a13 65%);
  --gold: #c8aa6e;
  --gold-d: #785a28;
  --ink: #f0e6d2;
  --ink-2: #a09b8c;
  --teal: #0ac8b9;
  --serif: 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
}
.dh__stage {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100%;
  padding: 14px 16px;
  box-sizing: border-box;
}
button {
  font: inherit;
  color: inherit;
}

/* ===== 横幅 ===== */
.hero {
  position: relative;
  flex: none;
  height: 350px;
  background: #010a13;
}
.hero__art {
  position: absolute;
  inset: 6px 6px 6px 38%;
}
.hero__frame {
  position: absolute;
  inset: 0;
  border: 48px solid transparent;
  border-image: var(--f-banner) 96 fill stretch;
  pointer-events: none;
  z-index: 4;
}
.hero__orn {
  position: absolute;
  left: 50%;
  top: 0;
  width: 120px;
  height: 12px;
  margin-left: -60px;
  background: var(--f-orn) center / 100% 100% no-repeat;
  z-index: 5;
  pointer-events: none;
}
.hero__left {
  position: absolute;
  left: 36px;
  top: 30px;
  width: 500px;
  max-width: calc(100% - 72px);
  z-index: 6;
}
.st {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--gold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st img {
  width: 16px;
  height: 16px;
}
.h1 {
  margin: 8px 0 2px;
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 2px 8px #000;
}
.h2 {
  margin: 0;
  font-size: 13px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.btnp {
  display: grid;
  place-items: center;
  width: 264px;
  height: 66px;
  margin-top: 30px;
  padding: 0 0 4px;
  border: 0;
  cursor: pointer;
  background: var(--bp-n) center / 100% 100% no-repeat;
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 6px;
  white-space: nowrap;
  text-shadow: 0 1px 6px #000;
}
.btnp:hover:not(:disabled) {
  background-image: var(--bp-h);
}
.btnp:active:not(:disabled) {
  background-image: var(--bp-p);
}
.btnp:disabled {
  background-image: var(--bp-d);
  color: var(--ink-2);
  cursor: default;
}
.row2 {
  display: flex;
  gap: 12px;
  margin-top: 14px;
}
.btns {
  display: grid;
  place-items: center;
  width: 150px;
  height: 34px;
  box-sizing: border-box;
  border: 8px solid transparent;
  border-image: var(--bs-n) 16 fill stretch;
  background: none;
  padding: 0;
  cursor: pointer;
  color: #cdbe91;
  font-size: 13px;
  white-space: nowrap;
}
.btns:hover:not(:disabled) {
  border-image-source: var(--bs-h);
  color: var(--ink);
}
.btns:active:not(:disabled) {
  border-image-source: var(--bs-p);
}
.btns:disabled {
  border-image-source: var(--bs-d);
  color: #5b5a56;
  cursor: default;
}
.hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  font-size: 13px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
}
.hint__t {
  overflow: hidden;
  text-overflow: ellipsis;
}
.hint__btn {
  flex: none;
  border: 0;
  padding: 0;
  background: none;
  cursor: pointer;
  color: var(--teal);
}
.hint__btn:hover:not(:disabled) {
  text-decoration: underline;
}
.hint__btn.is-warn {
  color: #e0b35a;
}

/* ===== 面板 ===== */
.grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  min-height: 300px;
}
.p {
  position: relative;
  min-width: 0;
  overflow: hidden;
  padding: 4px;
  border: 14px solid transparent;
  border-image: var(--f-panel) 48 fill stretch;
  background: linear-gradient(180deg, rgba(10, 20, 40, 0.9), rgba(1, 10, 19, 0.95)) padding-box;
}
.ph {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  white-space: nowrap;
  min-width: 0;
}
.ph img {
  width: 18px;
  height: 18px;
  flex: none;
}
.ph b {
  font-family: var(--serif);
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--gold);
  overflow: hidden;
  text-overflow: ellipsis;
}
.ph span {
  margin-left: auto;
  flex: none;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  color: #5b5a56;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  font-size: 12.5px;
  border: 0;
  border-top: 1px solid #1e2328;
  background: none;
  padding: 0;
  white-space: nowrap;
  text-align: left;
}
.row:first-of-type {
  border-top: 0;
}
.row.is-btn {
  cursor: pointer;
}
.row.is-btn:hover .row__n {
  color: var(--gold);
}
.ava {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 50%;
  border: 1.5px solid var(--gold-d);
  box-sizing: border-box;
}
.row__n {
  min-width: 0;
  flex: 1;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row__v {
  flex: none;
  text-decoration: none;
  color: var(--gold);
}
.tier {
  width: 20px;
  height: 20px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 800;
  color: #010a13;
  background: linear-gradient(#f0e6d2, #c8aa6e);
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
}
.chips {
  display: flex;
  gap: 4px;
  flex: none;
}
.chips img {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1.5px solid var(--gold-d);
  box-sizing: border-box;
  object-fit: cover;
}
.news {
  position: relative;
  display: block;
  width: 100%;
  height: 110px;
  margin-bottom: 8px;
  border: 0;
  padding: 0;
  cursor: pointer;
  background: #0a1428;
}
.news__im {
  position: absolute;
  inset: 3px;
  background: #0a1428 50% 20% / cover no-repeat;
}
.news__fr {
  position: absolute;
  inset: 0;
  background: var(--f-news) center / 100% 100% no-repeat;
}
.news__t {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 10px;
  font-size: 14px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 4px #000;
}
.li {
  font-size: 12px;
  line-height: 24px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.li::before {
  content: '◆ ';
  color: var(--gold-d);
  font-size: 9px;
}
.free {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.free__c {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  border: 0;
  padding: 0;
  background: none;
  cursor: pointer;
}
.free__img {
  width: 50px;
  height: 50px;
  border: 1px solid var(--gold-d);
  box-sizing: border-box;
}
.free__n {
  max-width: 100%;
  font-size: 11px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.free__tag {
  position: absolute;
  top: 0;
  right: 50%;
  margin-right: -25px;
  padding: 0 3px;
  font-size: 10px;
  font-style: normal;
  line-height: 14px;
  color: #010a13;
  background: var(--ink-2);
}
.free__tag.is-up {
  background: var(--teal);
}
.free__tag.is-down {
  background: #e07a7a;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 18px;
  font-size: 12px;
  color: #5b5a56;
  white-space: nowrap;
  overflow: hidden;
}
.empty img {
  width: 120px;
  height: 80px;
  opacity: 0.8;
}
.empty span {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 窄窗口：面板 2×2，整页滚动 */
@media (max-width: 1000px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    flex: none;
  }
  .p {
    height: 300px;
  }
  .hero__left {
    width: 420px;
  }
}
</style>
