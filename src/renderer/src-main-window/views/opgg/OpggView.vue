<template>
  <!-- 1.6.54：英雄榜与出装页同宽 1100；英雄榜上方加本版前五 -->
  <div
    class="relative mx-auto flex w-full max-w-[1100px] flex-col px-2 pt-1 pb-2"
  >
    <OpggTabAndFilters class="mb-1" />
    <!-- 1.6.54：英雄榜上方「本版前五」卡片，页面不再只有一张窄表 -->
    <AramTopPicks v-if="currentTab === 'champions'" class="mb-2" />

    <KeepAlive>
      <OpggChampionTable class="min-h-0 flex-1" v-if="currentTab === 'champions'" />
      <OpggChampion class="min-h-0 flex-1" v-else-if="currentTab === 'champion'" />
    </KeepAlive>

    <SessionChampions />
  </div>
</template>

<script setup lang="ts">
import OpggChampion from './OpggChampion.vue'
import OpggChampionTable from './OpggChampionTable.vue'
import OpggTabAndFilters from './OpggTabAndFilters.vue'
import { useOpgg } from './context'
import AramTopPicks from './widgets/AramTopPicks.vue'
import SessionChampions from './widgets/SessionChampions.vue'

const { currentTab } = useOpgg()
</script>
