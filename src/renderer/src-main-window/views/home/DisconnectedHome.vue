<template>
  <!-- 1.6.39 未连接默认页（设计稿 A）：两个客户端都没连上时盖住两个世界的主内容区 -->
  <section class="dh" :class="{ 'is-compact': compact, 'is-tiny': tiny }" :style="{ '--dh-t': `${SWEEP_S}s`, '--dh-lcu-d': `${LCU_HIT_S}s`, '--dh-tft-d': `${TFT_HIT_S}s` }" aria-label="等待游戏客户端">
    <!-- 右侧：海克斯宝石 + 扫描环 + 两个客户端探针（窄窗口隐藏） -->
    <div class="dh__art" aria-hidden="true">
      <div class="dh__art-box">
        <img class="dh__gem" :src="gemUrl" alt="" draggable="false" />
        <svg class="dh__ring" viewBox="-340 -340 680 680">
          <defs>
            <radialGradient id="dh-glow">
              <stop offset="0" stop-color="#3fd0c2" stop-opacity=".2" />
              <stop offset=".55" stop-color="#3fd0c2" stop-opacity=".04" />
              <stop offset="1" stop-color="#3fd0c2" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="dh-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#3fd0c2" stop-opacity="0" />
              <stop offset="1" stop-color="#3fd0c2" stop-opacity=".34" />
            </linearGradient>
          </defs>
          <circle r="330" fill="url(#dh-glow)" />
          <g stroke="#d4af37" fill="none">
            <circle r="292" stroke-opacity=".18" />
            <g stroke-opacity=".35">
              <line
                v-for="i in 60"
                :key="i"
                x1="0"
                y1="-292"
                x2="0"
                :y2="i % 5 === 1 ? -278 : -284"
                :transform="`rotate(${(i - 1) * 6})`"
              />
            </g>
            <circle class="dh__dash" r="250" stroke-opacity=".28" stroke-dasharray="2 7" />
            <circle
              class="dh__arc"
              r="212"
              stroke-opacity=".5"
              stroke-width="1.2"
              stroke-dasharray="210 40 60 40 380 120 120 200"
            />
            <circle r="176" stroke-opacity=".16" />
          </g>
          <!-- 扫描扇区 + 扫描线：整组旋转 -->
          <g class="dh__sweep">
            <path d="M0 0 L0 -250 A250 250 0 0 1 176.8 -176.8 Z" fill="url(#dh-sweep)" />
            <line x1="0" y1="0" x2="0" y2="-250" stroke="#3fd0c2" stroke-opacity=".85" stroke-width="1.4" transform="rotate(45)" />
          </g>
          <!-- 两个客户端探针 -->
          <g transform="rotate(-48)">
            <g :class="['dh__probe-dot', 'dh__probe-dot--lcu', `is-${lcu.tone}`]">
              <circle cy="-212" r="5" />
              <circle class="dh__pulse" cy="-212" r="11" fill="none" />
            </g>
          </g>
          <g transform="rotate(132)">
            <g :class="['dh__probe-dot', 'dh__probe-dot--tft', `is-${tft.tone}`]">
              <circle cy="-212" r="5" />
              <circle class="dh__pulse" cy="-212" r="11" fill="none" />
            </g>
          </g>
        </svg>
        <div class="dh__probe dh__probe--lcu" :class="`is-${lcu.tone}`">
          <span class="dh__dots"><b /><b /><b /></span>英雄联盟 <b>{{ lcu.short }}</b>
        </div>
        <div class="dh__probe dh__probe--tft" :class="`is-${tft.tone}`">
          <span class="dh__dots"><b /><b /><b /></span>云顶之弈 <b>{{ tft.short }}</b>
        </div>
      </div>
    </div>

    <div class="dh__main">
      <div class="dh__hero">
        <div class="dh__eyebrow"><span class="dh__dots"><b /><b /><b /></span>等待游戏客户端</div>
        <h1 class="dh__title">打开游戏，<br class="dh__br" />Haru 随时就位</h1>
        <p class="dh__lead">英雄联盟或云顶之弈一启动，Haru 会自动识别并连接，不需要任何设置。</p>

        <div class="dh__clients">
          <div class="dh__client dh__client--lcu" :class="`is-${lcu.tone}`">
            <div class="dh__art" :style="{ backgroundImage: `url(${artLolUrl})` }" />
            <div class="dh__mk"><i>LOL</i></div>
            <div class="dh__client-text">
              <div class="dh__client-name">英雄联盟客户端</div>
              <div class="dh__client-sub">海克斯大乱斗 · 匹配 / 排位</div>
            </div>
            <div class="dh__st" :class="`is-${lcu.tone}`">
              <span class="dh__st-text"><i class="dh__st-dot" />{{ lcu.text }}</span>
              <span class="dh__bar" :class="{ 'is-on': lcu.scanning }" />
            </div>
          </div>
          <div class="dh__client dh__client--tft" :class="`is-${tft.tone}`">
            <div class="dh__art dh__art--tft" :style="{ backgroundImage: `url(${artTftUrl})` }" />
            <div class="dh__mk"><i>TFT</i></div>
            <div class="dh__client-text">
              <div class="dh__client-name">
                云顶之弈客户端<span class="dh__chess"><img v-for="c in chessUrls" :key="c" :src="c" alt="" /></span>
              </div>
              <div class="dh__client-sub">独立客户端 · 也能从 LOL 进入</div>
            </div>
            <div class="dh__st" :class="`is-${tft.tone}`">
              <span class="dh__st-text"><i class="dh__st-dot" />{{ tft.text }}</span>
              <span class="dh__bar" :class="{ 'is-on': tft.scanning }" />
            </div>
          </div>
        </div>

        <div class="dh__cta">
          <button
            type="button"
            class="dh__btn dh__btn--primary"
            :class="{ 'is-busy': wegameLaunching }"
            :disabled="wegameLaunching"
            @click="launchWeGame"
          >
            <svg class="dh__i" viewBox="0 0 16 16" style="fill: currentColor; stroke: none"><path d="M4.5 2.8v10.4L13 8z" /></svg>
            启动 WeGame
          </button>
          <button
            type="button"
            class="dh__btn dh__btn--ghost"
            :class="{ 'is-busy': rescanning }"
            :disabled="rescanning"
            v-tip="'立即重新查找英雄联盟和云顶客户端（平时每隔几秒会自动找）'"
            @click="rescan"
          >
            <svg class="dh__i dh__spin" viewBox="0 0 16 16">
              <path d="M13.2 6.2A5.4 5.4 0 0 0 3.1 5.4M2.8 9.8a5.4 5.4 0 0 0 10.1.8" />
              <path d="M3 2.6v2.9h2.9M13 13.4v-2.9h-2.9" />
            </svg>
            重新扫描
          </button>
          <div class="dh__or">也可以点左上角<br /><b>HARU 图标</b>启动</div>
        </div>

        <div class="dh__feats">
          <div class="dh__label">连上后自动开启</div>
          <div class="dh__chips">
            <button
              v-for="f in feats"
              :key="f.key"
              type="button"
              class="dh__chip"
              :class="{ 'is-off': !f.on }"
              v-tip="{ title: `${f.name} · ${f.on ? '已开启' : '已关闭'}`, body: `${f.desc}\n点击打开对应设置` }"
              @click="openSettingsModal(f.setting)"
            >
              <svg class="dh__i" viewBox="0 0 16 16" v-html="f.icon" />
              <b>{{ f.name }}</b>
              <small v-if="!f.on">未开</small>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 离线也能看 -->
    <div class="dh__quick-wrap">
      <div class="dh__label">离线也能看</div>
      <div class="dh__quick">
        <button type="button" class="dh__qa" @click="go({ name: 'tft', params: { section: 'lineups' } })">
          <div class="dh__qa-text">
            <div class="dh__qa-ti">云顶阵容排行</div>
            <div class="dh__qa-ds">{{ lineupDesc }}</div>
          </div>
          <div v-if="lineupHeroes.length" class="dh__av">
            <TftChampionAvatar
              v-for="h in lineupHeroes"
              :key="h.heroId"
              class="dh__av-u"
              :champion="h"
              :size="34"
              hide-cost
              no-patch
            />
          </div>
          <svg class="dh__i dh__go" viewBox="0 0 16 16"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
        </button>

        <button type="button" class="dh__qa" @click="go({ name: 'aram' })">
          <div class="dh__qa-text">
            <div class="dh__qa-ti">大乱斗出装</div>
            <div class="dh__qa-ds">{{ aramDesc }}</div>
          </div>
          <div v-if="aramIcons.length" class="dh__av">
            <span v-for="a in aramIcons" :key="a.id" class="dh__av-u dh__av-u--round" v-tip="a.name">
              <img :src="a.url" alt="" loading="lazy" @error="onAramIconError(a.id)" />
            </span>
          </div>
          <svg class="dh__i dh__go" viewBox="0 0 16 16"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
        </button>

        <button type="button" class="dh__qa" @click="go({ name: 'events', query: { tab: 'news' } })">
          <div class="dh__qa-text">
            <div class="dh__qa-ti">版本资讯</div>
            <div class="dh__qa-ds">{{ news?.label ?? newsFallback }}</div>
          </div>
          <div v-if="news && news.total > 0" class="dh__big">{{ news.total }}<small>项改动</small></div>
          <svg class="dh__i dh__go" viewBox="0 0 16 16"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
        </button>
      </div>
    </div>

    <!-- 底栏 -->
    <footer class="dh__foot">
      <button
        v-if="as.isWindows"
        type="button"
        class="dh__foot-item"
        :class="as.isElevated ? 'is-ok' : 'is-warn'"
        :disabled="as.isElevated"
        v-tip="as.isElevated ? '连接客户端、全局快捷键可正常使用' : '连接客户端、全局快捷键等需要管理员权限。点击以管理员身份重新启动'"
        @click="!as.isElevated && app.relaunchAsAdministrator()"
      >
        <svg class="dh__i" viewBox="0 0 16 16">
          <path d="M8 1.8l5 1.9v4.1c0 3.1-2.1 5.4-5 6.4-2.9-1-5-3.3-5-6.4V3.7z" />
          <path v-if="as.isElevated" d="M5.8 8l1.5 1.5 2.9-3" />
          <path v-else d="M8 5.4v3.2M8 10.6v.1" />
        </svg>
        管理员权限 {{ as.isElevated ? '已获取' : '未获取' }}
      </button>
      <button type="button" class="dh__foot-item" @click="openSettingsModal('auto.accept')">
        <svg class="dh__i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.3" /><path d="M5.2 8.3l1.9 1.9 3.8-4.2" /></svg>
        自动接受 {{ ags.settings.autoAcceptEnabled ? '已开启 · 连上后生效' : '已关闭' }}
      </button>
      <span class="dh__foot-item dh__foot-sync">
        <svg class="dh__i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>
        {{ syncText }}
      </span>
      <span class="dh__foot-sp" />
      <span class="dh__foot-item">v{{ as.version }}</span>
      <button type="button" class="dh__foot-item" @click="openSettingsModal()">
        <svg class="dh__i" viewBox="0 0 16 16">
          <circle cx="8" cy="8" r="2.2" />
          <path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.3 1.3M11.1 11.1l1.3 1.3M3.6 12.4l1.3-1.3M11.1 4.9l1.3-1.3" />
        </svg>
        设置 <span class="dh__kbd">{{ as.isMacOS ? '⌘,' : 'Ctrl+,' }}</span>
      </button>
    </footer>
  </section>
</template>

<script setup lang="ts">
// 1.6.55：雷达一圈 = 一次扫描周期。扫描线（起始 45°，顺时针）扫到探针时，探针闪一下、对应卡片的进度条走满并亮一下
const SWEEP_S = 4
const hitAt = (deg: number) => +((((deg - 45) % 360) + 360) % 360 / 360 * SWEEP_S).toFixed(3)
const LCU_HIT_S = hitAt(-48)
const TFT_HIT_S = hitAt(132)

import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { toast } from '@renderer-shared/components/haru-hints/toast'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LEAGUE_CLIENT_UX_MAIN_NAMESPACE } from '@renderer-shared/shards/league-client-ux/context'
import { useLeagueClientUxStore } from '@renderer-shared/shards/league-client-ux/store'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { groupAramPatch, groupCount, groupTftPatch } from '@shared/haru/patch-news'
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { matchPatchChampion } from '@shared/haru/tft-patch'
import type { Hero } from '@shared/data-sources/gtimg'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { shortLineupTime } from '@shared/tft/lineup-filter'
import type { TftChess } from '@shared/tft/tencent-data'
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { type RouteLocationRaw, useRouter } from 'vue-router'

import artLolUrl from '@main-window/assets/home/art-lol.webp'
import artTftUrl from '@main-window/assets/home/art-tft.webp'
import chess1 from '@main-window/assets/home/chess-da_19_ahri.webp'
import chess2 from '@main-window/assets/home/chess-da_akalikda19.webp'
import chess3 from '@main-window/assets/home/chess-da_akali_truedamage19.webp'
import gemUrl from '@main-window/assets/home/gem.jpg'
import { aramAugmentOverlayEnabled, aramAutoItemSetEnabled } from '@main-window/composables/haru-prefs'
import { useHaruNews } from '@main-window/composables/useHaruNews'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { useWeGame } from '@main-window/composables/useWeGame'
import { useMainWindowAppContext } from '@main-window/context'
import TftChampionAvatar from '@main-window/views/tft/TftChampionAvatar.vue'
import { useTftData } from '@main-window/views/tft/use-tft-data'
import { useTftPatch } from '@main-window/views/tft/use-tft-patch'

import { dayTime, lcuCardState, lineupSummary, newsSummary, shortStatDate, tftCardState } from './disconnected-home'
import { browseOffline } from './use-disconnected-home'

const { openSettingsModal, contentHeight } = useMainWindowAppContext()
const router = useRouter()
const ipc = useInstance(AkariIpcRenderer)
const app = useInstance(AppCommonRenderer)
const lc = useInstance(LeagueClientRenderer)
const as = useAppCommonStore()
const ags = useAutoGameflowStore()
const lcs = useLeagueClientStore()
const lcuxs = useLeagueClientUxStore()
const tows = useTftOverlayWindowStore()
const eas = useExtraAssetsStore()

// 矮窗口（内容区 < 700 高）收紧间距
const compact = computed(() => contentHeight.value > 0 && contentHeight.value < 700)
// 很矮（接近最小窗口 600 高）：再省掉副标题
const tiny = computed(() => contentHeight.value > 0 && contentHeight.value < 620)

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

// ===== 启动 WeGame（复用 1.6.38 顶栏图标的启动逻辑与「没找到」提示）=====
const { launch: launchWeGame, launching: wegameLaunching } = useWeGame({
  onNotFound: () => openSettingsModal('general.wegamePath')
})

// ===== 重新扫描：立即刷新英雄联盟进程列表 + 云顶接口扫描 =====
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
    // 扫到唯一一个英雄联盟客户端但没自动连上（如关了自动连接）：直接连
    const list = lcuxs.launchedClients
    if (!lcs.isConnected && !lcs.isInConnectionLoop && list.length === 1) {
      lc.connect({ ...list[0], force: true } as any)
      toast({ kind: 'info', key: 'rescan', title: '找到英雄联盟客户端，正在连接…' })
    } else if (list.length > 1 && !lcs.isConnected) {
      toast({ kind: 'info', key: 'rescan', title: '开着多个英雄联盟客户端', sub: '到「我的」底部的连接状态里选一个连接' })
    } else if (!list.length && !tftStatus.value?.clientActive) {
      toast({ kind: 'info', key: 'rescan', title: '还没找到游戏客户端', sub: '打开游戏后会自动连接，不用一直点' })
    }
  } finally {
    // 至少转一圈，免得按了没反应
    setTimeout(() => (rescanning.value = false), 600)
  }
}

// ===== 连上后自动开启（真实开关状态，点击跳到对应设置）=====
const ICONS = {
  accept: '<circle cx="8" cy="8" r="6.3"/><path d="M5.2 8.3l1.9 1.9 3.8-4.2"/>',
  items: '<path d="M2.5 13.5l6.3-6.3"/><path d="M8.2 2.6h5.2v5.2"/><path d="M13.4 2.6L8.8 7.2"/><path d="M3.6 10.2l2.2 2.2"/>',
  hex: '<path d="M8 1.6l5.5 3.2v6.4L8 14.4 2.5 11.2V4.8z"/><path d="M8 5.2l2.3 2.8L8 10.8 5.7 8z"/>',
  tft: '<rect x="2.3" y="2.3" width="4.6" height="4.6" rx="1"/><rect x="9.1" y="2.3" width="4.6" height="4.6" rx="1"/><rect x="2.3" y="9.1" width="4.6" height="4.6" rx="1"/><rect x="9.1" y="9.1" width="4.6" height="4.6" rx="1"/>'
}
const feats = computed(() => [
  {
    key: 'accept',
    name: '自动接受',
    on: ags.settings.autoAcceptEnabled,
    desc: '匹配成功即刻接受，云顶也管',
    setting: 'auto.accept',
    icon: ICONS.accept
  },
  {
    key: 'items',
    name: '出装注入',
    on: aramAutoItemSetEnabled.value,
    desc: '锁定英雄后写入国服推荐出装（装备页）',
    setting: 'aram.autoItems',
    icon: ICONS.items
  },
  {
    key: 'hex',
    name: '海克斯推荐',
    on: aramAugmentOverlayEnabled.value,
    desc: '大乱斗对局中置顶显示推荐海克斯',
    setting: 'aram.augmentOverlay',
    icon: ICONS.hex
  },
  {
    key: 'tft',
    name: '云顶阵容',
    on: tows.settings.autoShowInTft,
    desc: '进入云顶对局时自动打开小窗，跟随当前阵容',
    setting: 'tft.overlayAutoShow',
    icon: ICONS.tft
  }
])

// ===== 离线入口 =====
const go = (to: RouteLocationRaw) => {
  browseOffline()
  void router.replace(to)
}

// 云顶阵容（启动时已在后台同步，这里只读）
const { lineups, chessById, meta, isLoading, error, lineupsLatest, lastCheckedAt, remoteUpdatedAt, chess } =
  useTftData()
const lineupInfo = computed(() => lineupSummary(lineups.value))
const lineupHeroes = computed(() =>
  lineupInfo.value.heroIds.map((id) => chessById.value.get(id)).filter((c): c is TftChess => !!c)
)
const lineupDesc = computed(() => {
  const s = lineupInfo.value
  if (!s.total) return isLoading.value ? '正在获取阵容…' : error.value ? '暂时没拿到阵容数据' : '打开看腾讯官方阵容库'
  const head = s.sCount ? `S 级 ${s.sCount} 套` : `共 ${s.total} 套`
  const t = shortLineupTime(lineupsLatest.value)
  return t ? `${head} · ${t} 更新` : head
})

// 大乱斗：掌盟英雄排行（主进程有缓存），卡片上显示前几名头像
const aramRank = shallowRef<AramHeroRank | null>(null)
const aramLoading = ref(true)
const brokenIcons = reactive(new Set<number>())
const aramIcons = computed(() =>
  [...(aramRank.value?.heroes ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .map((h) => ({ id: h.championId, hero: eas.heroListMap[h.championId] as Hero | undefined }))
    .filter((x) => x.hero?.alias && !brokenIcons.has(x.id))
    .slice(0, 4)
    .map((x) => ({
      id: x.id,
      name: x.hero!.title || x.hero!.name,
      url: `https://game.gtimg.cn/images/lol/act/img/champion/${x.hero!.alias}.png`
    }))
)
const onAramIconError = (id: number) => brokenIcons.add(id)
const aramDesc = computed(() => {
  const r = aramRank.value
  if (!r?.heroes.length) return aramLoading.value ? '正在获取掌盟数据…' : '打开看英雄出装'
  const d = shortStatDate(r.statDate)
  return `${d ? `数据 ${d} · ` : ''}${r.heroes.length} 位英雄${r.stale ? ' · 缓存' : ''}`
})

// 版本资讯（大乱斗 + 云顶公告改动条数）
const { patchNotes, patchLoading, loadPatchNotes } = useHaruNews()
const tftPatch = useTftPatch()
const costOf = (name: string) => matchPatchChampion(name, chess.value)?.cost || undefined
const news = computed(() => {
  const tp = tftPatch.result.value?.patch
  const ap = patchNotes.value?.patches?.[0]
  const tftN = tp ? groupTftPatch(tp, costOf).reduce((n, g) => n + groupCount(g), 0) : 0
  const aramN = ap ? groupAramPatch(ap).reduce((n, g) => n + groupCount(g), 0) : 0
  return newsSummary(
    tp ? { version: tp.version, count: tftN } : null,
    ap ? { version: ap.version, count: aramN } : null
  )
})
const newsFallback = computed(() =>
  patchLoading.value || tftPatch.loading.value ? '正在获取版本公告…' : '国服官网版本公告'
)

// 底栏：数据同步
const syncText = computed(() => {
  const v = meta.value?.version
  const t = dayTime(lastCheckedAt.value ?? remoteUpdatedAt.value)
  if (isLoading.value && !v) return '数据同步中…'
  if (!v) return error.value ? '数据未同步' : '数据未同步 · 等待获取'
  if (error.value) return `数据 ${v} · 本地缓存`
  return `数据 ${v} 已同步${t ? ` · ${t}` : ''}`
})

onMounted(async () => {
  void loadPatchNotes()
  try {
    aramRank.value = await ipc.call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
  } catch {
    // 留空，显示中性文字
  } finally {
    aramLoading.value = false
  }
})
// 1.6.56：客户端卡片背景 = 至臻皮肤原画（真实伤害亚索 / K/DA 阿狸），云顶卡右侧三枚当前赛季棋子；均为腾讯官方素材，打包离线可用
const chessUrls = [chess1, chess2, chess3]
</script>

<style scoped>
.dh {
  --dh-pad: clamp(24px, 6vw, 96px);
  --dh-line: rgba(212, 175, 55, 0.16);
  --dh-line-strong: rgba(212, 175, 55, 0.34);
  --dh-line-2: rgba(255, 255, 255, 0.07);
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  container-type: inline-size;
  container-name: dh;
  color: var(--la-text-1);
  background:
    linear-gradient(90deg, rgba(10, 10, 12, 0.92) 0, rgba(10, 10, 12, 0.88) 34%, rgba(10, 10, 12, 0.55) 56%, rgba(10, 10, 12, 0.35) 100%),
    radial-gradient(ellipse at 72% 42%, rgba(27, 24, 16, 0.6), transparent 60%);
}

/* ---------- 右侧主视觉 ---------- */
.dh__art {
  position: absolute;
  top: 0;
  right: var(--dh-pad);
  bottom: 150px;
  left: calc(var(--dh-pad) + 660px);
  container-type: size;
  pointer-events: none;
  display: grid;
  place-items: center;
}
.dh__art-box {
  position: relative;
  width: min(100cqw, 100cqh, 700px);
  aspect-ratio: 1;
}
.dh__gem {
  position: absolute;
  left: 16%;
  top: 16%;
  width: 68%;
  height: 68%;
  object-fit: cover;
  border-radius: 50%;
  -webkit-mask: radial-gradient(circle, #000 44%, transparent 68%);
  mask: radial-gradient(circle, #000 44%, transparent 68%);
  opacity: 0.92;
  user-select: none;
}
.dh__ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.dh__sweep {
  animation: dh-spin var(--dh-t, 4s) linear infinite;
}
.dh__dash {
  animation: dh-spin 90s linear infinite reverse;
}
.dh__arc {
  animation: dh-spin 48s linear infinite;
}
.dh__probe-dot {
  fill: var(--la-warn);
  stroke: var(--la-warn);
}
.dh__probe-dot.is-ok {
  fill: var(--la-ok);
  stroke: var(--la-ok);
}
.dh__pulse {
  stroke-opacity: 0.5;
  transform-box: fill-box;
  transform-origin: center;
  animation: dh-ping var(--dh-t, 4s) linear infinite;
}
.dh__probe {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--la-text-2);
  white-space: nowrap;
  background: rgba(10, 10, 12, 0.78);
  border: 1px solid rgba(232, 182, 74, 0.28);
}
.dh__probe b {
  color: var(--la-warn);
  font-weight: 700;
}
.dh__probe.is-ok b {
  color: var(--la-ok);
}
/* 探针点在 -48° / 132°、半径 212/680：标签挂在旁边 */
.dh__probe--lcu {
  left: 15%;
  top: 17.5%;
}
.dh__probe--tft {
  right: 2%;
  top: 70%;
}

/* ---------- 左侧文案 ---------- */
.dh__main {
  position: relative;
  flex: 1 0 auto;
  display: flex;
  align-items: center;
  padding: clamp(28px, 6vh, 64px) var(--dh-pad) 24px;
}
.dh__hero {
  width: min(640px, 100%);
}
.dh__dots {
  display: inline-flex;
  gap: 3px;
  align-items: center;
}
.dh__dots b {
  display: block;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--la-warn);
  opacity: 0.25;
  animation: dh-dot 1.2s steps(1) infinite;
}
.dh__dots b:nth-child(2) {
  animation-delay: 0.4s;
}
.dh__dots b:nth-child(3) {
  animation-delay: 0.8s;
}
.dh__probe.is-ok .dh__dots b {
  background: var(--la-ok);
  animation: none;
  opacity: 0.8;
}
.dh__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 28px;
  padding: 0 12px 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(232, 182, 74, 0.3);
  background: rgba(232, 182, 74, 0.07);
  color: var(--la-warn);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}
.dh__title {
  margin: 22px 0 0;
  font-size: clamp(34px, 3.2vw, 46px);
  line-height: 1.18;
  font-weight: 900;
  letter-spacing: 1px;
  background: linear-gradient(180deg, #fbf0cc, #d9b555 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.dh__lead {
  margin: 14px 0 0;
  max-width: 520px;
  font-size: 15px;
  line-height: 1.75;
  color: var(--la-text-2);
}
.dh__clients {
  margin-top: 28px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 540px;
}
.dh__client {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 64px;
  padding: 0 18px 0 14px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(23, 22, 26, 0.92), rgba(17, 17, 21, 0.75));
  border: 1px solid var(--dh-line);
}
.dh__mk {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-weight: 900;
  font-size: 13px;
  letter-spacing: 0.5px;
  color: var(--la-gold-1);
  background: radial-gradient(circle at 30% 20%, #3a3018, #16140e);
  border: 1px solid var(--dh-line-strong);
}
.dh__client-text {
  min-width: 0;
}
.dh__client-name {
  font-size: 15px;
  font-weight: 700;
}
.dh__client-sub {
  margin-top: 3px;
  font-size: 12px;
  color: var(--la-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__st {
  margin-left: auto;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--la-warn);
}
.dh__st.is-ok {
  color: var(--la-ok);
}
.dh__bar {
  position: relative;
  width: 96px;
  height: 3px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.07);
}
/* 1.6.55：进度条和雷达同一周期——扫描线扫到这个客户端的探针时正好走满 */
.dh__bar.is-on::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 2px;
  transform-origin: left center;
  background: linear-gradient(90deg, rgba(232, 182, 74, 0.15), var(--la-warn));
  box-shadow: 0 0 6px rgba(232, 182, 74, 0.6);
  animation: dh-fill var(--dh-t, 4s) linear infinite;
}
.dh__client.is-scan,
.dh__client.is-warn {
  animation: dh-card-hit var(--dh-t, 4s) linear infinite;
}
.dh__probe.is-scan,
.dh__probe.is-warn {
  animation: dh-probe-hit var(--dh-t, 4s) linear infinite;
}
.dh__client.dh__client--lcu,
.dh__probe.dh__probe--lcu,
.dh__client--lcu .dh__bar.is-on::after,
.dh__probe-dot--lcu .dh__pulse {
  animation-delay: calc(var(--dh-lcu-d, 0s) - var(--dh-t, 4s));
}
.dh__client.dh__client--tft,
.dh__probe.dh__probe--tft,
.dh__client--tft .dh__bar.is-on::after,
.dh__probe-dot--tft .dh__pulse {
  animation-delay: calc(var(--dh-tft-d, 0s) - var(--dh-t, 4s));
}
.dh__client.is-ok {
  border-color: rgba(79, 209, 165, 0.45);
  background: linear-gradient(90deg, rgba(20, 40, 34, 0.85), rgba(17, 17, 21, 0.75));
}
.dh__client {
  transition:
    border-color 0.2s,
    background 0.2s;
}
.dh__client.is-scan .dh__mk,
.dh__client.is-warn .dh__mk {
  box-shadow: 0 0 0 1px rgba(212, 175, 55, 0.12), 0 0 14px rgba(212, 175, 55, 0.12);
}
.dh__client.is-ok .dh__mk {
  color: var(--la-ok);
  border-color: rgba(79, 209, 165, 0.5);
}
.dh__st-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dh__st-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 6px currentColor;
}
.dh__st.is-ok .dh__bar {
  background: rgba(79, 209, 165, 0.6);
}

.dh__cta {
  margin-top: 26px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.dh__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  padding: 0 26px;
  border-radius: 11px;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    filter 0.15s,
    border-color 0.15s,
    color 0.15s;
}
.dh__btn--primary {
  border: 0;
  background: var(--la-gold-fill);
  color: #1a1408;
  font-weight: 800;
  box-shadow:
    0 6px 24px rgba(212, 175, 55, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
}
.dh__btn--primary:hover {
  filter: brightness(1.08);
}
.dh__btn--ghost {
  border: 1px solid var(--dh-line-2);
  background: transparent;
  color: var(--la-text-2);
}
.dh__btn--ghost:hover {
  border-color: var(--dh-line-strong);
  color: var(--la-gold-1);
}
.dh__btn:disabled {
  cursor: default;
}
.dh__btn.is-busy {
  opacity: 0.75;
}
.dh__btn.is-busy .dh__spin {
  animation: dh-spin-css 0.6s linear infinite;
}
.dh__btn:focus-visible,
.dh__chip:focus-visible,
.dh__qa:focus-visible,
.dh__foot-item:focus-visible {
  outline: 2px solid var(--la-gold-2);
  outline-offset: 2px;
}
.dh__or {
  margin-left: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--la-text-3);
}
.dh__or b {
  color: var(--la-gold-1);
  font-weight: 600;
}

.dh__feats {
  margin-top: 30px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 18px;
}
.dh__label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--la-text-3);
}
.dh__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.dh__chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(63, 208, 194, 0.2);
  background: var(--la-teal-bg);
  font-size: 13px;
  color: var(--la-text-1);
  cursor: pointer;
  transition: border-color 0.15s;
}
.dh__chip:hover {
  border-color: rgba(63, 208, 194, 0.5);
}
.dh__chip .dh__i {
  width: 15px;
  height: 15px;
  color: var(--la-teal);
}
.dh__chip b {
  font-weight: 700;
}
.dh__chip small {
  font-size: 12px;
  color: var(--la-text-3);
}
.dh__chip.is-off {
  border-color: var(--dh-line-2);
  background: rgba(255, 255, 255, 0.03);
  color: var(--la-text-2);
}
.dh__chip.is-off .dh__i {
  color: var(--la-text-3);
}
.dh__chip.is-off:hover {
  border-color: var(--dh-line-strong);
}

/* ---------- 离线也能看 ---------- */
.dh__quick-wrap {
  position: relative;
  padding: 0 var(--dh-pad) clamp(20px, 4vh, 44px);
}
.dh__quick {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.dh__qa {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  height: 96px;
  padding: 0 20px;
  border-radius: 14px;
  border: 1px solid var(--dh-line);
  background: rgba(17, 17, 21, 0.86);
  color: var(--la-text-1);
  text-align: left;
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.dh__qa::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18px;
  bottom: 18px;
  width: 2px;
  border-radius: 2px;
  background: var(--la-gold-2);
  opacity: 0.7;
}
.dh__qa:hover {
  border-color: var(--dh-line-strong);
  background: rgba(23, 22, 26, 0.92);
}
.dh__qa-text {
  min-width: 0;
}
.dh__qa-ti {
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}
.dh__qa-ds {
  margin-top: 5px;
  font-size: 12px;
  color: var(--la-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__av {
  display: flex;
  margin-left: auto;
  padding-left: 8px;
  flex-shrink: 0;
}
.dh__av > * + * {
  margin-left: -8px;
}
.dh__av-u {
  box-shadow: 0 0 0 2px #111115;
  border-radius: 7px;
}
.dh__av-u--round {
  width: 34px;
  height: 34px;
  border-radius: 7px;
  overflow: hidden;
  border: 2px solid #9aa3b2;
  background: #1d1d24;
}
.dh__av-u--round img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.dh__big {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 24px;
  font-weight: 800;
  color: var(--la-gold-1);
  font-variant-numeric: tabular-nums;
}
.dh__big small {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--la-text-3);
}
.dh__go {
  flex-shrink: 0;
  color: var(--la-gold-1);
}
.dh__qa-text + .dh__go {
  margin-left: auto;
}

/* ---------- 底栏 ---------- */
.dh__foot {
  position: sticky;
  bottom: 0;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 22px;
  height: 34px;
  padding: 0 var(--dh-pad);
  border-top: 1px solid var(--dh-line-2);
  background: rgba(10, 10, 12, 0.9);
  font-size: 12px;
  color: var(--la-text-3);
  white-space: nowrap;
  z-index: 2;
}
.dh__foot-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  min-height: 28px;
}
button.dh__foot-item:not(:disabled) {
  cursor: pointer;
}
button.dh__foot-item:not(:disabled):hover {
  color: var(--la-gold-1);
}
.dh__foot-item.is-ok {
  color: var(--la-ok);
}
.dh__foot-item.is-warn {
  color: var(--la-warn);
}
.dh__foot-item .dh__i {
  width: 14px;
  height: 14px;
}
.dh__foot-sp {
  flex: 1;
}
.dh__foot-sync {
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__kbd {
  display: inline-block;
  padding: 0 5px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-bottom-width: 2px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 16px;
  color: var(--la-text-2);
}

.dh__i {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  stroke: currentColor;
  fill: none;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* ---------- 窄 / 矮窗口 ---------- */
/* 宽度 < 1200：隐藏主视觉，文案独占 */
@container dh (max-width: 1199px) {
  .dh__art {
    display: none;
  }
}
/* 宽度 1000–1279：三张卡片并排变窄，头像最多 2 个 */
@container dh (min-width: 1000px) and (max-width: 1279px) {
  .dh__qa {
    gap: 12px;
    padding: 0 16px;
  }
  .dh__av > :nth-child(n + 3) {
    display: none;
  }
  .dh__big {
    font-size: 20px;
  }
}
/* 宽度 < 1000（最小窗口 840）：三张卡片仍并排，只留标题和摘要 */
@container dh (max-width: 999px) {
  .dh__quick {
    gap: 8px;
  }
  .dh__qa {
    height: 64px;
    gap: 8px;
    padding: 0 12px 0 16px;
  }
  .dh__qa::before {
    top: 14px;
    bottom: 14px;
  }
  .dh__av,
  .dh__big {
    display: none;
  }
  .dh__qa-text {
    flex: 1;
  }
  .dh__foot-sync,
  .dh__foot-item:nth-child(2) {
    display: none;
  }
}
@container dh (max-width: 759px) {
  .dh__quick {
    grid-template-columns: 1fr;
  }
}
@container dh (max-width: 1199px) {
  .dh__br {
    display: none;
  }
}
.dh.is-compact .dh__br {
  display: none;
}
.dh.is-compact .dh__title {
  margin-top: 16px;
  font-size: 34px;
}
.dh.is-compact .dh__lead {
  margin-top: 8px;
}
.dh.is-compact .dh__clients {
  margin-top: 18px;
  gap: 8px;
}
.dh.is-compact .dh__client {
  height: 56px;
}
.dh.is-compact .dh__cta {
  margin-top: 18px;
}
.dh.is-compact .dh__feats {
  margin-top: 18px;
}
.dh.is-compact .dh__qa {
  height: 76px;
}
.dh.is-tiny .dh__lead {
  display: none;
}
.dh.is-tiny .dh__main {
  padding-top: 20px;
  padding-bottom: 18px;
}
.dh.is-tiny .dh__qa {
  height: 64px;
}
.dh.is-compact .dh__art {
  bottom: 120px;
}

@keyframes dh-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes dh-spin-css {
  to {
    transform: rotate(360deg);
  }
}
@keyframes dh-fill {
  0% {
    transform: scaleX(0);
    opacity: 1;
  }
  96% {
    transform: scaleX(1);
    opacity: 1;
  }
  100% {
    transform: scaleX(1);
    opacity: 0;
  }
}
@keyframes dh-ping {
  0% {
    transform: scale(0.6);
    opacity: 0.95;
  }
  30% {
    transform: scale(2.2);
    opacity: 0;
  }
  100% {
    transform: scale(2.2);
    opacity: 0;
  }
}
@keyframes dh-card-hit {
  0%,
  100% {
    border-color: rgba(232, 182, 74, 0.6);
    box-shadow: 0 0 16px rgba(232, 182, 74, 0.12);
  }
  12%,
  92% {
    border-color: var(--dh-line);
    box-shadow: none;
  }
}
@keyframes dh-probe-hit {
  0%,
  100% {
    border-color: rgba(63, 208, 194, 0.7);
    box-shadow: 0 0 12px rgba(63, 208, 194, 0.35);
  }
  25%,
  90% {
    border-color: rgba(232, 182, 74, 0.28);
    box-shadow: none;
  }
}
@keyframes dh-dot {
  0% {
    opacity: 1;
  }
  33% {
    opacity: 0.6;
  }
  66% {
    opacity: 0.25;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dh *,
  .dh *::before,
  .dh *::after {
    animation: none !important;
    transition: none !important;
  }
  .dh__bar.is-on::after {
    transform: none;
  }
}

/* ---------- 1.6.56 客户端卡片：原画背景 + 六边形徽记 + 胶囊状态 + 底边扫描条 ---------- */
.dh__clients {
  max-width: 600px;
  gap: 12px;
}
.dh__client {
  position: relative;
  overflow: hidden;
  height: 92px;
  gap: 14px;
  padding: 0 18px 0 18px;
  border-color: rgba(212, 175, 55, 0.22);
  background: #101014;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
}
.dh__client::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background: linear-gradient(90deg, #0e0e12 32%, rgba(14, 14, 18, 0.45) 72%, rgba(14, 14, 18, 0.12));
  pointer-events: none;
}
.dh__client > *:not(.dh__art) {
  position: relative;
  z-index: 1;
}
.dh__art {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-size: cover;
  background-position: right 22%;
  opacity: 0.62;
  -webkit-mask-image: linear-gradient(90deg, transparent 20%, #000 72%);
  mask-image: linear-gradient(90deg, transparent 20%, #000 72%);
  transition: opacity 0.3s;
}
.dh__art--tft {
  background-position: right 28%;
}
.dh__client.is-ok {
  background: #0f1513;
}
.dh__client.is-ok .dh__art {
  opacity: 0.78;
}
.dh__mk {
  width: 50px;
  height: 56px;
  border: 0;
  border-radius: 0;
  padding: 0;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: linear-gradient(160deg, #f3d98b, #8a6a1f);
  box-shadow: none !important;
}
.dh__mk i {
  display: grid;
  place-items: center;
  width: 44px;
  height: 50px;
  clip-path: inherit;
  background: linear-gradient(160deg, #1d1a13, #0c0b09);
  font-style: normal;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 1px;
  color: var(--la-gold-1);
}
.dh__client.is-ok .dh__mk {
  background: linear-gradient(160deg, #9ff0c0, #2f9a62);
}
.dh__client.is-ok .dh__mk i {
  color: #9ff0c0;
}
.dh__client-name {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 1px;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
}
.dh__client-sub {
  margin-top: 5px;
  color: #a49e8c;
}
.dh__chess {
  margin-left: auto;
  display: flex;
  gap: 4px;
  flex: none;
}
.dh__chess img {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid rgba(212, 175, 55, 0.5);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
}
.dh__chess img:nth-child(2) {
  transform: translateY(-7px);
}
.dh__chess + .dh__st {
  margin-left: 8px;
}
.dh__client > .dh__st {
  position: static;
  gap: 0;
}
.dh__st-text {
  position: relative;
  z-index: 1;
}
.dh__st-text {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  white-space: nowrap;
  background: rgba(232, 182, 74, 0.12);
  border: 1px solid rgba(232, 182, 74, 0.35);
  backdrop-filter: blur(4px);
}
.dh__st.is-ok .dh__st-text {
  background: rgba(79, 209, 165, 0.12);
  border-color: rgba(79, 209, 165, 0.45);
}
/* 扫描条贴卡片底边，满宽 */
.dh__bar {
  position: absolute !important;
  left: 0;
  right: 0;
  bottom: 0;
  width: auto;
  height: 3px;
  border-radius: 0;
  z-index: 2 !important;
}
.dh__st.is-ok .dh__bar {
  background: linear-gradient(90deg, #2f9a62, #5fd38a);
}
@media (max-width: 1100px) {
  .dh__chess {
    display: none;
  }
}

/* 1.6.58：原画按人物裁成横幅，只铺右侧 64%，人物脸和上半身完整露出；棋子挪到标题旁 */
.dh__art {
  left: 36%;
  background-size: cover;
  background-position: center 22%;
  opacity: 0.85;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 38%);
  mask-image: linear-gradient(90deg, transparent 0, #000 38%);
}
.dh__art--tft {
  background-position: center 30%;
}
.dh__client::before {
  background: linear-gradient(90deg, #0e0e12 34%, rgba(14, 14, 18, 0.3) 62%, rgba(14, 14, 18, 0) 88%);
}
.dh__client.is-ok .dh__art {
  opacity: 0.95;
}
.dh__client-name {
  display: flex;
  align-items: center;
  gap: 10px;
}
.dh__chess {
  margin-left: 0;
  gap: 3px;
}
.dh__chess img {
  width: 22px;
  height: 22px;
  border-radius: 6px;
}
.dh__chess img:nth-child(2) {
  transform: none;
}
</style>
