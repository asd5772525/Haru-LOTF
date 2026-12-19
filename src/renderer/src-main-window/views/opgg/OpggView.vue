<template>
  <!-- 1.6.49：紧凑版式居中：英雄列表最宽 860（只剩 # / 英雄 / 梯队 / 胜率 / 登场率），单英雄出装最宽 1100 -->
  <div
    class="relative mx-auto flex w-full flex-col px-2 pt-1 pb-2"
    :class="currentTab === 'champions' ? 'max-w-[860px]' : 'max-w-[1100px]'"
  >
    <OpggTabAndFilters class="mb-1" />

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
import SessionChampions from './widgets/SessionChampions.vue'

const { currentTab } = useOpgg()
</script>
