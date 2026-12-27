<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <!-- 1.6.72：自动领取放顶部一整条，奖励 / 任务 / 活动三栏并排，空的时候只占一行 -->
      <div class="claim-page">
        <AutoClaimPanel />
        <div class="claim-grid">
          <RewardClaimTool />
          <MissionClaimTool />
          <!-- 和 Rewards 里面重叠, 因此只需要一个就行了 -->
          <EventHubClaimTool />
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { NScrollbar } from 'naive-ui'

import AutoClaimPanel from './AutoClaimPanel.vue'
import EventHubClaimTool from './EventHubClaimTool.vue'
import MissionClaimTool from './MissionClaimTool.vue'
import RewardClaimTool from './RewardClaimTool.vue'
</script>

<style scoped>
.claim-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px 24px;
  box-sizing: border-box;
}
.claim-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
  align-items: start;
}
</style>
