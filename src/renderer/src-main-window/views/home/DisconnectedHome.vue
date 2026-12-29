<template>
  <!--
    1.6.81 未连接首页（设计稿 B9）：符文之地 · 流浪者神殿场景 + 三个入口（启动 WeGame / 启动英雄联盟（推荐）/ 启动云顶之弈）
    + 一行状态提示。背景只有一张神殿图（复用指挥台符文之地主图）+ CSS 星空渐变，无毛玻璃、无底栏。
  -->
  <section
    class="dh"
    :class="{ 'is-compact': compact, 'is-tiny': tiny }"
    aria-label="未连接客户端"
  >
    <div class="dh__sky" aria-hidden="true" />
    <img class="dh__shrine" :src="shrineUrl" alt="" draggable="false" aria-hidden="true" />
    <div class="dh__shade" aria-hidden="true" />
    <img
      v-for="c in 4"
      :key="c"
      class="dh__corner"
      :class="`is-c${c}`"
      :src="cornerUrl"
      alt=""
      draggable="false"
      aria-hidden="true"
    />

    <div class="dh__main">
      <header class="dh__head">
        <div class="dh__eyebrow"><i />RUNETERRA · WANDERERS SHRINE<i /></div>
        <h1 class="dh__title">流浪者神殿</h1>
        <p class="dh__sub">选择一个入口，开始你的旅程</p>
      </header>

      <div class="dh__cards">
        <button
          v-for="c in cards"
          :key="c.key"
          type="button"
          class="dh__card"
          :class="[`is-${c.key}`, { 'is-rec': c.rec, 'is-busy': c.busy }]"
          :disabled="c.busy"
          :aria-label="c.title + c.name"
          v-tip="c.tip"
          @click="c.run()"
        >
          <span v-if="c.rec" class="dh__rec">推荐</span>
          <span class="dh__medal"><img :src="c.icon" alt="" draggable="false" /></span>
          <span class="dh__ct">{{ c.title }}</span>
          <span class="dh__cn">{{ c.name }}</span>
          <span class="dh__ce">{{ c.en }}</span>
          <span class="dh__cd" :class="c.stateTone && `is-${c.stateTone}`">
            <i v-if="c.stateTone" class="dh__dot" />{{ c.desc }}
          </span>
          <span class="dh__go">{{ c.busy ? '启动中…' : '启 动' }}<b>›</b></span>
        </button>
      </div>

      <div class="dh__hint">
        <span class="dh__hint-line" />
        <span class="dh__hint-t" :title="hintTitle">{{ hint }}</span>
        <button
          type="button"
          class="dh__hint-btn"
          :disabled="rescanning"
          v-tip="'立即重新查找英雄联盟和云顶客户端（平时每隔几秒会自动找）'"
          @click="rescan"
        >
          {{ rescanning ? '扫描中…' : '重新扫描' }}
        </button>
        <button
          v-if="as.isWindows && !as.isElevated"
          type="button"
          class="dh__hint-btn is-warn"
          v-tip="'连接客户端、全局快捷键等需要管理员权限。点击以管理员身份重新启动'"
          @click="app.relaunchAsAdministrator()"
        >
          以管理员身份重启
        </button>
        <span class="dh__hint-line" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { toast } from '@renderer-shared/components/haru-hints/toast'
import leagueIco from '@renderer-shared/assets/ico/league.ico'
import weGameIco from '@renderer-shared/assets/ico/wegame.ico'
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
import { TFT_CLIENT_NAMESPACE } from '@shared/haru/tft-client'
import { computed, ref } from 'vue'

import cornerUrl from '@main-window/assets/hub/corners/runeterra.webp'
import tftEmblem from '@main-window/assets/hub/emblems/bandle.webp'
import shrineUrl from '@main-window/assets/hub/regions/runeterra/main.webp'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import { useWeGame } from '@main-window/composables/useWeGame'
import { useMainWindowAppContext } from '@main-window/context'

import { lcuCardState, tftCardState } from './disconnected-home'

const { openSettingsModal, contentHeight } = useMainWindowAppContext()
const ipc = useInstance(AkariIpcRenderer)
const app = useInstance(AppCommonRenderer)
const lc = useInstance(LeagueClientRenderer)
const ci = useInstance(ClientInstallationRenderer)
const cis = useClientInstallationStore()
const as = useAppCommonStore()
const lcs = useLeagueClientStore()
const lcuxs = useLeagueClientUxStore()

// 矮窗口（内容区 < 700 高）收紧间距；很矮（接近最小窗口）再省掉副标题和英文
const compact = computed(() => contentHeight.value > 0 && contentHeight.value < 700)
const tiny = computed(() => contentHeight.value > 0 && contentHeight.value < 620)

// ===== 两个客户端状态（只用在卡片说明行和提示行）=====
const { status: tftStatus, known: tftKnown, refresh: refreshTft } = useTftClientStatus()
const lcu = computed(() =>
  lcuCardState({
    connected: lcs.isConnected,
    connecting: !!lcs.isInConnectionLoop,
    launched: lcuxs.launchedClients.length
  })
)
const tft = computed(() => tftCardState(tftStatus.value, tftKnown.value))

// ===== 启动 =====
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
    toast({ kind: 'error', key: 'lol', title: '英雄联盟启动失败', sub: String(e?.message ?? e).slice(0, 80) })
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
  toast({ kind: 'info', key: 'tft-hint', title: '在 WeGame 里点「云顶之弈」', sub: '也可以从英雄联盟客户端进入云顶' })
}

const cards = computed(() => [
  {
    key: 'wegame',
    title: '启动',
    name: 'WeGame',
    en: 'WEGAME',
    desc: '腾讯游戏平台',
    stateTone: '' as '' | 'ok' | 'warn' | 'scan',
    icon: weGameIco,
    rec: false,
    busy: wegameLaunching.value,
    tip: '打开 WeGame（已经开着会切到已有窗口）',
    run: launchWeGame
  },
  {
    key: 'lol',
    title: '启动',
    name: '英雄联盟',
    en: 'LEAGUE OF LEGENDS',
    desc: lcu.value.tone === 'scan' ? '海克斯大乱斗 · 匹配排位' : lcu.value.text,
    stateTone: lcu.value.tone === 'scan' ? ('' as const) : lcu.value.tone,
    icon: leagueIco,
    rec: true,
    busy: lolLaunching.value,
    tip: '启动英雄联盟客户端，登录后自动连接',
    run: launchLol
  },
  {
    key: 'tft',
    title: '启动',
    name: '云顶之弈',
    en: 'TEAMFIGHT TACTICS',
    desc: tft.value.tone === 'scan' ? '阵容推荐 · 对局小窗' : tft.value.text,
    stateTone: tft.value.tone === 'scan' ? ('' as const) : tft.value.tone,
    icon: tftEmblem,
    rec: false,
    busy: wegameLaunching.value,
    tip: '打开 WeGame 启动云顶之弈独立客户端',
    run: launchTft
  }
])

const hint = computed(() => '未连接客户端 · 选择游戏启动后将自动尝试连接')
const hintTitle = computed(() => `英雄联盟：${lcu.value.text}\n云顶之弈：${tft.value.text}`)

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
    setTimeout(() => (rescanning.value = false), 600)
  }
}
</script>

<style scoped>
.dh {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  isolation: isolate;
  color: #e8dfc8;
  background: #070b16;
}
/* 星空：两层径向渐变 + 稀疏星点（纯 CSS，无图） */
.dh__sky {
  position: absolute;
  inset: 0;
  z-index: -3;
  background:
    radial-gradient(1px 1px at 12% 18%, rgba(255, 255, 255, 0.7), transparent 60%),
    radial-gradient(1px 1px at 28% 8%, rgba(255, 255, 255, 0.5), transparent 60%),
    radial-gradient(1.5px 1.5px at 44% 22%, rgba(230, 220, 255, 0.7), transparent 60%),
    radial-gradient(1px 1px at 63% 12%, rgba(255, 255, 255, 0.55), transparent 60%),
    radial-gradient(1.5px 1.5px at 78% 26%, rgba(255, 240, 210, 0.7), transparent 60%),
    radial-gradient(1px 1px at 88% 9%, rgba(255, 255, 255, 0.5), transparent 60%),
    radial-gradient(1px 1px at 7% 44%, rgba(255, 255, 255, 0.45), transparent 60%),
    radial-gradient(1px 1px at 94% 48%, rgba(255, 255, 255, 0.45), transparent 60%),
    radial-gradient(60% 50% at 50% 38%, rgba(88, 70, 170, 0.32), transparent 70%),
    radial-gradient(40% 40% at 80% 20%, rgba(200, 170, 110, 0.1), transparent 70%),
    radial-gradient(50% 60% at 15% 70%, rgba(10, 200, 185, 0.07), transparent 70%),
    linear-gradient(180deg, #0a0f22 0%, #0b1024 45%, #070b16 100%);
}
/* 神殿：贴底居中，被三张卡片压住上半部分 */
.dh__shrine {
  position: absolute;
  z-index: -2;
  left: 50%;
  bottom: -6%;
  height: 92%;
  max-width: 120%;
  transform: translateX(-50%);
  object-fit: contain;
  opacity: 0.78;
  pointer-events: none;
  user-select: none;
}
.dh__shade {
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(44% 46% at 50% 52%, rgba(7, 11, 22, 0.55), transparent 75%),
    linear-gradient(180deg, rgba(7, 11, 22, 0.25), transparent 30%, transparent 70%, rgba(7, 11, 22, 0.7));
}
.dh__corner {
  position: absolute;
  width: 72px;
  height: 72px;
  opacity: 0.7;
  pointer-events: none;
}
.dh__corner.is-c1 {
  left: 10px;
  top: 10px;
}
.dh__corner.is-c2 {
  right: 10px;
  top: 10px;
  transform: scaleX(-1);
}
.dh__corner.is-c3 {
  left: 10px;
  bottom: 10px;
  transform: scaleY(-1);
}
.dh__corner.is-c4 {
  right: 10px;
  bottom: 10px;
  transform: scale(-1, -1);
}

.dh__main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 24px 32px;
}
.dh__head {
  text-align: center;
  white-space: nowrap;
}
.dh__eyebrow {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 11px;
  letter-spacing: 0.24em;
  color: #cdb987;
  text-shadow: 0 1px 6px #070b16, 0 0 2px #070b16;
}
.dh__eyebrow i {
  width: 56px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(200, 170, 110, 0.7));
}
.dh__eyebrow i:last-child {
  transform: scaleX(-1);
}
.dh__title {
  margin: 8px 0 4px;
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #f3e3b8;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
}
.dh__sub {
  margin: 0;
  font-size: 13px;
  color: #d6ccb2;
  text-shadow: 0 1px 6px #070b16, 0 0 2px #070b16;
}

.dh__cards {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 22px;
}
.dh__card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 196px;
  padding: 26px 14px 16px;
  border: 1px solid rgba(200, 170, 110, 0.38);
  border-radius: 6px;
  background:
    linear-gradient(180deg, rgba(200, 170, 110, 0.07), transparent 40%),
    linear-gradient(180deg, #121a30 0%, #0c1222 100%);
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.5),
    inset 0 0 0 1px rgba(0, 0, 0, 0.4);
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.18s,
    border-color 0.18s,
    box-shadow 0.18s;
}
.dh__card::before {
  /* 内框细金线 */
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px solid rgba(200, 170, 110, 0.14);
  border-radius: 3px;
  pointer-events: none;
}
.dh__card:hover:not(:disabled) {
  transform: translateY(-3px);
  border-color: rgba(240, 220, 168, 0.7);
}
.dh__card:disabled {
  cursor: progress;
}
.dh__card.is-tft {
  background:
    linear-gradient(180deg, rgba(120, 90, 200, 0.12), transparent 45%),
    linear-gradient(180deg, #141632 0%, #0d1024 100%);
}
.dh__card.is-rec {
  width: 216px;
  padding-top: 32px;
  padding-bottom: 20px;
  border-color: rgba(240, 210, 140, 0.85);
  background:
    radial-gradient(90% 50% at 50% 0%, rgba(240, 200, 120, 0.16), transparent 70%),
    linear-gradient(180deg, #16203c 0%, #0d1428 100%);
  box-shadow:
    0 0 0 1px rgba(240, 210, 140, 0.25),
    0 0 26px rgba(232, 190, 100, 0.28),
    0 14px 34px rgba(0, 0, 0, 0.55);
}
.dh__rec {
  position: absolute;
  top: -1px;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 1px 12px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: #1a1206;
  background: linear-gradient(180deg, #f6e2ae, #c9a356);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}
.dh__medal {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 35%, #1d2846, #0a0f1e 70%);
  box-shadow:
    0 0 0 2px #8a7344,
    0 0 0 4px rgba(10, 14, 26, 0.9),
    0 0 0 5px rgba(200, 170, 110, 0.4),
    0 6px 16px rgba(0, 0, 0, 0.5);
}
.dh__medal img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.is-rec .dh__medal {
  width: 72px;
  height: 72px;
  box-shadow:
    0 0 0 2px #e0c27e,
    0 0 0 4px rgba(10, 14, 26, 0.9),
    0 0 0 5px rgba(240, 210, 140, 0.55),
    0 0 18px rgba(240, 200, 120, 0.35);
}
.is-rec .dh__medal img {
  width: 46px;
  height: 46px;
}
.dh__ct {
  margin-top: 16px;
  font-size: 13px;
  color: #c9bfa6;
  letter-spacing: 0.3em;
}
.dh__cn {
  max-width: 100%;
  margin-top: 2px;
  font-size: 22px;
  line-height: 30px;
  font-weight: 700;
  color: #f4e6c0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.is-rec .dh__cn {
  font-size: 24px;
  color: #ffe9b3;
}
.dh__ce {
  max-width: 100%;
  margin-top: 2px;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: #9c8e6c;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__cd {
  display: flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(200, 170, 110, 0.14);
  font-size: 12px;
  color: #a9a08a;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__cd.is-ok {
  color: #6fe0c8;
}
.dh__cd.is-warn {
  color: #ecc56a;
}
.dh__dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}
.dh__go {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  margin-top: 14px;
  border: 1px solid rgba(200, 170, 110, 0.35);
  border-radius: 3px;
  font-size: 13px;
  letter-spacing: 0.2em;
  color: #d8c9a2;
  background: linear-gradient(180deg, #1a2238, #121828);
}
.dh__go b {
  font-weight: 400;
  letter-spacing: 0;
}
.is-rec .dh__go {
  height: 34px;
  border-color: #f0d590;
  color: #1c1408;
  font-weight: 700;
  background: linear-gradient(180deg, #f3dca0 0%, #d2ad5e 55%, #b38c3e 100%);
  box-shadow: 0 0 14px rgba(232, 190, 100, 0.3);
}
.dh__card:hover:not(:disabled) .dh__go {
  border-color: rgba(240, 220, 168, 0.8);
}

.dh__hint {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  white-space: nowrap;
  font-size: 12px;
  color: #cfc4a6;
  text-shadow: 0 1px 6px #070b16, 0 0 2px #070b16;
}
.dh__hint-line {
  width: 60px;
  height: 1px;
  flex-shrink: 0;
  background: linear-gradient(90deg, transparent, rgba(200, 170, 110, 0.5));
}
.dh__hint-line:last-child {
  transform: scaleX(-1);
}
.dh__hint-t {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dh__hint-btn {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: none;
  font-size: 12px;
  color: #d9b96c;
  cursor: pointer;
}
.dh__hint-btn:hover:not(:disabled) {
  text-decoration: underline;
}
.dh__hint-btn.is-warn {
  color: #f0a35a;
}

/* 窄窗口（≤ 980 内容宽）：卡片收窄 */
@media (max-width: 980px) {
  .dh__cards {
    gap: 14px;
  }
  .dh__card {
    width: 176px;
  }
  .dh__card.is-rec {
    width: 196px;
  }
  .dh__cn {
    font-size: 20px;
  }
  .is-rec .dh__cn {
    font-size: 22px;
  }
}
.dh.is-compact .dh__main {
  gap: 18px;
}
.dh.is-compact .dh__card {
  padding-top: 20px;
  padding-bottom: 12px;
}
.dh.is-compact .dh__card.is-rec {
  padding-top: 24px;
  padding-bottom: 14px;
}
.dh.is-tiny .dh__sub,
.dh.is-tiny .dh__ce {
  display: none;
}
.dh.is-tiny .dh__medal {
  width: 52px;
  height: 52px;
}
.dh.is-tiny .dh__medal img {
  width: 32px;
  height: 32px;
}
@media (prefers-reduced-motion: reduce) {
  .dh__card {
    transition: none;
  }
}
</style>
