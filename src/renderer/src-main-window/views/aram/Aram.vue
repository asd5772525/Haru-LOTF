<template>
  <!-- 大乱斗：选人时是一屏决策面板；其余时候是 胜率榜（默认）/ 版本资讯 / 英雄数据 -->
  <div class="h-full w-full">
    <Transition name="tab-fade" mode="out-in">
      <NScrollbar v-if="inAramChampSelect" key="cs" class="h-full">
        <AramChampSelect />
      </NScrollbar>
      <div v-else key="data" class="aram">
        <nav class="aram__tabs">
          <button
            v-for="t in TABS"
            :key="t.key"
            class="aram__tab"
            :class="{ 'is-on': tab === t.key }"
            @click="tab = t.key"
          >
            {{ t.label }}
          </button>
        </nav>
        <div class="aram__body">
          <NScrollbar v-if="tab === 'rank'" class="h-full">
            <AramMayhemRanking class="mx-auto max-w-[1100px] px-4" @pick="openChampion" />
          </NScrollbar>
          <NScrollbar v-else-if="tab === 'news'" class="h-full">
            <AramNewsPanel class="mx-auto max-w-[1100px] px-4" />
          </NScrollbar>
          <OpggView v-else class="mx-auto h-full max-w-[1100px]" />
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { NScrollbar } from 'naive-ui'
import { computed, ref } from 'vue'

import OpggView from '../opgg/OpggView.vue'
import { provideOpgg } from '../opgg/context'
import AramChampSelect from './AramChampSelect.vue'
import AramMayhemRanking from './AramMayhemRanking.vue'
import AramNewsPanel from './AramNewsPanel.vue'
import { ARAM_MODES } from './modes'

defineOptions({ name: 'AramPage' })

const TABS = [
  { key: 'rank', label: '海克斯大乱斗胜率榜' },
  { key: 'news', label: '版本资讯' },
  { key: 'opgg', label: '英雄出装' }
] as const

// 每次打开默认显示海克斯大乱斗胜率榜
const tab = ref<(typeof TABS)[number]['key']>('rank')

const opgg = provideOpgg()

const lcs = useLeagueClientStore()

const inAramChampSelect = computed(
  () =>
    lcs.gameflow.phase === 'ChampSelect' &&
    !!lcs.champSelect.session &&
    ARAM_MODES.has(lcs.gameflow.session?.gameData.queue.gameMode ?? '')
)

/** 胜率榜点英雄：切到出装页，用大乱斗数据打开这个英雄 */
const openChampion = async (championId: number) => {
  tab.value = 'opgg'
  if (opgg.mode.value !== 'aram') {
    opgg.position.value = 'none'
    await opgg.changeMode('aram')
  }
  opgg.setTab('champion', championId)
}
</script>

<style scoped>
.aram {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}

.aram__tabs {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  padding: 12px 16px 8px;
}

.aram__tab {
  padding: 6px 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--la-dim);
  font-weight: 700;
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}

.aram__tab:hover {
  color: #fff;
}

.aram__tab.is-on {
  border-color: rgba(214, 178, 94, 0.35);
  background: rgba(214, 178, 94, 0.12);
  color: var(--la-gold-2);
}

.aram__body {
  flex: 1;
  min-height: 0;
}
</style>
