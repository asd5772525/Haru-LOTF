<template>
  <!-- 大乱斗：选人时是一屏决策面板，其余时候是英雄数据（排行 / 单英雄详情） -->
  <div class="h-full w-full">
    <Transition name="tab-fade" mode="out-in">
      <NScrollbar v-if="inAramChampSelect" key="cs" class="h-full">
        <AramChampSelect />
      </NScrollbar>
      <div v-else key="data" class="h-full w-full">
        <OpggView class="mx-auto h-full max-w-[1100px]" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { NScrollbar } from 'naive-ui'
import { computed } from 'vue'

import OpggView from '../opgg/OpggView.vue'
import { provideOpgg } from '../opgg/context'
import AramChampSelect from './AramChampSelect.vue'
import { ARAM_MODES } from './modes'

defineOptions({ name: 'AramPage' })

provideOpgg()

const lcs = useLeagueClientStore()

const inAramChampSelect = computed(
  () =>
    lcs.gameflow.phase === 'ChampSelect' &&
    !!lcs.champSelect.session &&
    ARAM_MODES.has(lcs.gameflow.session?.gameData.queue.gameMode ?? '')
)
</script>
