<template>
  <!-- 大乱斗：选人时是一屏决策面板；其余时候是 胜率榜（默认）/ 英雄出装；版本改动从页签行右侧的抽屉打开 -->
  <div class="h-full w-full">
    <Transition name="tab-fade" mode="out-in">
      <div v-if="inAramChampSelect" key="cs" class="aram">
        <nav class="haru-subnav">
          <button class="haru-subnav__tab" :class="{ 'is-on': csTab === 'pick' }" @click="pickCsTab('pick')">
            选人 · 替补席胜率
          </button>
          <button class="haru-subnav__tab" :class="{ 'is-on': csTab === 'build' }" @click="pickCsTab('build')">
            英雄出装 · 海克斯搭配
          </button>
          <span class="haru-subnav__hint">英雄定下来 2 秒后自动切到出装；换英雄可随时点回「选人」</span>
        </nav>
        <div class="aram__body">
          <NScrollbar v-if="csTab === 'pick'" class="h-full">
            <AramChampSelect @open-build="pickCsTab('build')" />
          </NScrollbar>
          <OpggView v-else class="h-full max-w-[1488px] px-4" />
        </div>
      </div>
      <div v-else key="data" class="aram">
        <nav class="haru-subnav">
          <button
            v-for="t in TABS"
            :key="t.key"
            class="haru-subnav__tab"
            :class="{ 'is-on': tab === t.key }"
            @click="tab = t.key"
          >
            {{ t.label }}
          </button>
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
          <NScrollbar v-if="tab === 'rank'" class="h-full">
            <div class="la-page">
              <AramChampionPool @pick="openChampion" />
              <AramMayhemRanking @pick="openChampion" />
            </div>
          </NScrollbar>
          <OpggView v-else class="h-full max-w-[1488px] px-4" />
        </div>
      </div>
    </Transition>
    <PatchNewsDrawer v-model:show="showNews" game="aram" />
  </div>
</template>

<script setup lang="ts">
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { NScrollbar } from 'naive-ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { vTip } from '@renderer-shared/components/haru-hints/tip'

import PatchNewsDrawer from '@main-window/views/events/PatchNewsDrawer.vue'

import OpggView from '../opgg/OpggView.vue'
import { provideOpgg } from '../opgg/context'
import AramChampionPool from './AramChampionPool.vue'
import AramChampSelect from './AramChampSelect.vue'
import AramMayhemRanking from './AramMayhemRanking.vue'
import { ARAM_MODES } from './modes'

defineOptions({ name: 'AramPage' })

const TABS = [
  { key: 'rank', label: '胜率榜' },
  { key: 'opgg', label: '英雄出装' }
] as const

// 每次打开默认显示胜率榜
const tab = ref<(typeof TABS)[number]['key']>('rank')

const opgg = provideOpgg()

const lcs = useLeagueClientStore()

const inAramChampSelect = computed(
  () =>
    lcs.gameflow.phase === 'ChampSelect' &&
    !!lcs.champSelect.session &&
    ARAM_MODES.has(lcs.gameflow.session?.gameData.queue.gameMode ?? '')
)

// 选人：英雄定下来后自动切到「英雄出装」（用户手动点回「选人」后，这个英雄不再自动切）
const csTab = ref<'pick' | 'build'>('pick')
const myChampionId = computed(() => lcs.champSelect.currentChampion || 0)
let manualFor: number | null = null
let jumpTimer: ReturnType<typeof setTimeout> | null = null
const pickCsTab = (t: 'pick' | 'build') => {
  csTab.value = t
  if (t === 'pick') manualFor = myChampionId.value
}
watch(
  [inAramChampSelect, myChampionId],
  ([inCs, id]) => {
    if (jumpTimer) clearTimeout(jumpTimer)
    if (!inCs) {
      csTab.value = 'pick'
      manualFor = null
      return
    }
    if (!id || manualFor === id) return
    jumpTimer = setTimeout(() => {
      if (inAramChampSelect.value && myChampionId.value === id && manualFor !== id) csTab.value = 'build'
    }, 2000)
  },
  { immediate: true }
)
onBeforeUnmount(() => jumpTimer && clearTimeout(jumpTimer))

/** 胜率榜点英雄：切到出装页，用大乱斗数据打开这个英雄 */
const openChampion = async (championId: number) => {
  tab.value = 'opgg'
  if (opgg.mode.value !== 'aram') {
    opgg.position.value = 'none'
    await opgg.changeMode('aram')
  }
  opgg.setTab('champion', championId)
}

// 版本改动：右侧抽屉，不跳出大乱斗
const showNews = ref(false)
</script>

<style scoped>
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
