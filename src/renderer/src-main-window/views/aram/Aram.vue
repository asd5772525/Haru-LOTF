<template>
  <!-- 大乱斗：选人时是一屏决策面板；其余时候只有英雄出装（1.6.46 去掉胜率榜）；版本改动从页签行右侧的抽屉打开 -->
  <!-- 1.6.73：大乱斗页放进当前城邦的场景里，和指挥台同一风格 -->
  <RegionStage>
    <Transition name="tab-fade" mode="out-in">
      <div v-if="inAramChampSelect" key="cs" class="aram">
        <nav v-if="!inSpecialChampSelect" class="haru-subnav">
          <button
            class="haru-subnav__tab"
            :class="{ 'is-on': csTab === 'pick' }"
            @click="pickCsTab('pick')"
          >
            选人 · 替补席胜率
          </button>
          <button
            class="haru-subnav__tab"
            :class="{ 'is-on': csTab === 'build' }"
            @click="pickCsTab('build')"
          >
            英雄出装 · 海克斯搭配
          </button>
          <span class="haru-subnav__hint"
            >英雄定下来后自动切到出装（换英雄 / 重随也会跟着切）；可随时点回「选人」</span
          >
        </nav>
        <!-- 1.6.40：无限火力 / 克隆 / 极限闪击等娱乐模式：只有出装 -->
        <nav v-else class="haru-subnav">
          <span class="haru-subnav__tab is-on">{{ specialMode?.label }} · 英雄出装</span>
          <span class="haru-subnav__hint"
            >娱乐模式：有 OP.GG 模式数据就用，没有用大乱斗出装；装备页只在这个模式的地图显示</span
          >
        </nav>
        <div class="aram__body">
          <NScrollbar v-if="csTab === 'pick' && !inSpecialChampSelect" class="h-full">
            <AramChampSelect @open-build="pickCsTab('build')" />
          </NScrollbar>
          <OpggView v-else class="h-full px-4" />
        </div>
      </div>
      <!-- 1.6.46：去掉胜率榜，平时只有英雄出装；搜英雄放在页头 -->
      <div v-else key="data" class="aram">
        <nav class="haru-subnav">
          <span class="haru-subnav__tab is-on">英雄出装</span>
          <NSelect
            class="aram__search"
            size="small"
            filterable
            clearable
            placeholder="搜英雄看出装"
            :value="null"
            :options="championOptions"
            :filter="filterChampion"
            @update:value="(v: number | null) => v && openChampion(v)"
          />
          <div class="haru-subnav__actions">
            <button
              type="button"
              class="haru-subnav__action"
              v-tip="'海克斯大乱斗本版本的英雄 / 海克斯 / 装备改动'"
              @click="showNews = true"
            >
              版本改动 ›
            </button>
          </div>
        </nav>
        <div class="aram__body">
          <OpggView class="h-full px-4" />
        </div>
      </div>
    </Transition>
    <PatchNewsDrawer v-model:show="showNews" game="aram" />
  </RegionStage>
</template>

<script setup lang="ts">
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { NScrollbar, NSelect, type SelectOption } from 'naive-ui'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { vTip } from '@renderer-shared/components/haru-hints/tip'

import RegionStage from '@main-window/components/region/RegionStage.vue'
import PatchNewsDrawer from '@main-window/views/events/PatchNewsDrawer.vue'

import OpggView from '../opgg/OpggView.vue'
import { provideOpgg } from '../opgg/context'
import AramChampSelect from './AramChampSelect.vue'
import { useAramBenchOverlay } from './use-aram-bench-overlay'
import { ARAM_MODES } from './modes'
import { resolveBuildMode } from '@shared/haru/build-modes'
import { useAramAugmentPicks } from './use-aram-augment-picks'
import { aramAugmentOverlayEnabled } from '@main-window/composables/haru-prefs'
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import {
  CS_JUMP_DELAY_MS,
  type CsViewState,
  csOnChampion,
  csOnManualTab,
  gameflowMyChampionId,
  inGameBuildChampion,
  inGameHoldKey,
  initialCsView,
  type LastCsChampion,
  myChampSelectChampionId,
  rememberCsChampion
} from '@shared/haru/aram-champ-select'

defineOptions({ name: 'AramPage' })

const opgg = provideOpgg()
const route = useRoute()
const router = useRouter()

const lcs = useLeagueClientStore()

// 1.6.40：大乱斗类 + 轮换娱乐模式的选人都由这里接管（娱乐模式只显示出装）
const csBuildMode = computed(() =>
  lcs.gameflow.phase === 'ChampSelect' && !!lcs.champSelect.session
    ? resolveBuildMode(lcs.gameflow.session?.gameData.queue.gameMode, {
        queueId: lcs.gameflow.session?.gameData.queue.id,
        mapId: (lcs.gameflow.session as any)?.map?.id
      })
    : null
)
const inAramChampSelect = computed(() => !!csBuildMode.value)
const specialMode = computed(() =>
  csBuildMode.value?.kind === 'special' ? csBuildMode.value : null
)
const inSpecialChampSelect = computed(() => !!specialMode.value)
const inAramLikeChampSelect = computed(
  () =>
    inAramChampSelect.value && ARAM_MODES.has(lcs.gameflow.session?.gameData.queue.gameMode ?? '')
)

// 选人：英雄定下来后自动切到「英雄出装」（用户手动点回「选人」后，这个英雄不再自动切）
// 1.6.38：英雄 id 改用 myChampSelectChampionId（myTeam 优先），替补席换英雄 / 重随也能跟上；逻辑见 @shared/haru/aram-champ-select
const csState = ref<CsViewState>(initialCsView())
const csTab = computed(() => csState.value.tab)
const myChampionId = computed(
  () =>
    myChampSelectChampionId(lcs.champSelect.session as any, lcs.champSelect.currentChampion) || 0
)
let jumpTimer: ReturnType<typeof setTimeout> | null = null
const pickCsTab = (t: 'pick' | 'build') => {
  if (jumpTimer) clearTimeout(jumpTimer)
  csState.value = csOnManualTab(csState.value, t, myChampionId.value)
}
watch(
  [inAramChampSelect, myChampionId],
  ([inCs, id]) => {
    if (jumpTimer) clearTimeout(jumpTimer)
    jumpTimer = null
    const r = csOnChampion(csState.value, inCs, id)
    csState.value = r.state
    if (!r.jump) return
    jumpTimer = setTimeout(() => {
      jumpTimer = null
      if (inAramChampSelect.value && myChampionId.value === id && csState.value.manualFor !== id)
        csState.value = { ...csState.value, tab: 'build' }
    }, CS_JUMP_DELAY_MS)
  },
  { immediate: true }
)
onBeforeUnmount(() => jumpTimer && clearTimeout(jumpTimer))

// 1.6.44：选人结束进入对局（GameStart / InProgress / Reconnect）后停在「英雄出装」显示本局英雄。
// 1.6.46 起普通页只有英雄出装（胜率榜已去掉），这里只负责切到本局英雄。
// 本局英雄：gameflow session 里自己的英雄优先（换英雄 / 重随后的最终结果），其次选人时记下的最后一个。
// 每局每个英雄只切一次，对局结束后不再干预。逻辑见 @shared/haru/aram-champ-select
let lastCsChampion: LastCsChampion | null = null
watch(
  [inAramChampSelect, myChampionId],
  ([inCs, id]) => {
    if (inCs)
      lastCsChampion = rememberCsChampion(
        lastCsChampion,
        id,
        lcs.gameflow.session?.gameData?.gameId
      )
  },
  { immediate: true }
)
const inGameBuildMode = computed(
  () =>
    !!resolveBuildMode(lcs.gameflow.session?.gameData?.queue?.gameMode, {
      queueId: lcs.gameflow.session?.gameData?.queue?.id,
      mapId: (lcs.gameflow.session as any)?.map?.id
    })
)
const inGameChampionId = computed(() =>
  inGameBuildChampion({
    phase: lcs.gameflow.phase,
    buildMode: inGameBuildMode.value,
    gameId: lcs.gameflow.session?.gameData?.gameId,
    gameflowChampionId: gameflowMyChampionId(
      lcs.gameflow.session?.gameData as any,
      lcs.summoner.me
    ),
    last: lastCsChampion
  })
)
let inGameHeldKey: string | null = null
watch(
  inGameChampionId,
  (id) => {
    if (!id) return
    const key = inGameHoldKey(lcs.gameflow.session?.gameData?.gameId, id)
    if (key === inGameHeldKey) return
    inGameHeldKey = key
    // 同一个英雄只切页签，不重新加载（选人时已经加载好了）
    if (opgg.championId.value === id) opgg.setTab('champion')
    else opgg.setTab('champion', id)
  },
  { immediate: true }
)

// 1.6.38：推荐海克斯 → 对局置顶小窗（只显示）。选人里英雄定下来、海克斯数据到了就写快照；回到大厅清空
const wm = useInstance(WindowManagerRenderer)
const tows = useTftOverlayWindowStore()
const csChampionRef = computed(() =>
  inAramLikeChampSelect.value ? myChampionId.value || null : null
)
const { snapshot: augmentSnapshot, groups: augmentGroups } = useAramAugmentPicks(
  csChampionRef,
  opgg
)
watch(
  [csChampionRef, augmentGroups, aramAugmentOverlayEnabled],
  () => {
    if (!aramAugmentOverlayEnabled.value) {
      if (tows.settings.aramAugments) void wm.tftOverlayWindow.setAramAugments(null)
      return
    }
    if (!csChampionRef.value) return
    const snap = augmentSnapshot(lcs.gameflow.session?.gameData?.gameId ?? null)
    if (snap) void wm.tftOverlayWindow.setAramAugments(snap)
  },
  { deep: false }
)
const ARAM_FLOW_PHASES = new Set([
  'ChampSelect',
  'GameStart',
  'InProgress',
  'Reconnect',
  'WaitingForStats',
  'PreEndOfGame',
  'EndOfGame'
])
watch(
  () => [lcs.gameflow.phase, lcs.gameflow.session?.gameData?.queue?.gameMode] as const,
  ([phase, mode]) => {
    const inAramFlow = ARAM_MODES.has(mode ?? '') && ARAM_FLOW_PHASES.has(phase ?? '')
    if (!inAramFlow && tows.settings.aramAugments) void wm.tftOverlayWindow.setAramAugments(null)
  },
  { immediate: true }
)

// 1.6.46：大乱斗选人时置顶小窗显示「我的英雄 + 替补席」掌盟胜率前 10；离开选人清空
useAramBenchOverlay(inAramLikeChampSelect, myChampionId)

// 1.6.46：页头搜英雄（没连客户端时用腾讯英雄列表）
const eas = useExtraAssetsStore()
const championOptions = computed<SelectOption[]>(() => {
  const ids = new Set<number>([
    ...Object.keys(lcs.gameData.champions).map(Number),
    ...Object.keys(eas.heroListMap ?? {}).map(Number)
  ])
  const out: SelectOption[] = []
  for (const id of ids) {
    if (!(id > 0)) continue
    const g = (eas.heroListMap as any)?.[id]
    const c = lcs.gameData.champions[id]
    const label = g?.title || c?.name
    if (!label) continue
    const kw = [g?.title, g?.name, g?.alias, c?.name, c?.alias, g?.keywords]
      .filter(Boolean)
      .join(',')
    out.push({ label: g?.name && g.name !== label ? `${label} · ${g.name}` : label, value: id, kw })
  }
  return out.sort((a, b) => String(a.label).localeCompare(String(b.label), 'zh-CN'))
})
const filterChampion = (pattern: string, option: SelectOption) =>
  String(option.kw ?? option.label)
    .toLowerCase()
    .includes(pattern.trim().toLowerCase())

/** 搜英雄：用大乱斗数据打开这个英雄的出装 */
const openChampion = async (championId: number) => {
  if (opgg.mode.value !== 'aram') {
    opgg.position.value = 'none'
    await opgg.changeMode('aram')
  }
  opgg.setTab('champion', championId)
}

// 1.6.63：顶栏命令栏选英雄 → /aram?champion=ID，打开后清掉参数
watch(
  () => route.query.champion,
  async (v) => {
    const id = Number(v)
    if (!(id > 0)) return
    await openChampion(id)
    void router.replace({ name: 'aram' })
  },
  { immediate: true }
)

// 版本改动：右侧抽屉，不跳出大乱斗
const showNews = ref(false)
</script>

<style scoped>
.aram__search {
  width: 200px;
  margin-left: 8px;
}

.aram {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}

.aram__body {
  flex: 1;
  min-height: 0;
}
</style>
