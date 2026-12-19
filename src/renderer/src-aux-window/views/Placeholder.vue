<template>
  <AuxIdlePanel v-if="isIdle" />
  <div v-else class="relative -mt-4 flex h-full flex-col items-center justify-center">
    <NIcon class="relative mb-4 text-[80px] opacity-40">
      <AkariLogo />
    </NIcon>
    <span
      class="mt-2 text-sm font-normal text-gray-500 dark:text-gray-400"
      v-if="lcs.gameflow.phase === 'InProgress'"
      >{{ t('auxWindow.placeholder.inProgress') }}</span
    >
    <span
      class="mt-2 text-sm font-normal text-gray-500 dark:text-gray-400"
      v-else-if="lcs.champSelect.session && lcs.champSelect.session.isSpectating"
      >{{ t('auxWindow.placeholder.idle') }}</span
    >
    <span class="mt-2 text-sm font-normal text-gray-500 dark:text-gray-400" v-else>{{
      t('auxWindow.placeholder.idle')
    }}</span>
  </div>
</template>

<script setup lang="ts">
import AuxIdlePanel from '@aux-window/components/AuxIdlePanel.vue'
import AkariLogo from '@renderer-shared/assets/icon/AkariLogo.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { useTranslation } from 'i18next-vue'
import { NIcon } from 'naive-ui'
import { computed } from 'vue'

const { t } = useTranslation()

const lcs = useLeagueClientStore()

// 1.6.46：游戏中 / 观战等进行中状态保持原样，其余空闲态用紧凑面板
const isIdle = computed(
  () =>
    lcs.gameflow.phase !== 'InProgress' &&
    !(lcs.champSelect.session && lcs.champSelect.session.isSpectating)
)
</script>

<style scoped></style>
