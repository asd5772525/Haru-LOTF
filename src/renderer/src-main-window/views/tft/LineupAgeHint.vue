<template>
  <!-- 「只收近 N 天」过滤后几乎没剩时的提示（不是空白列表） -->
  <div v-if="lineupAgeStats.hint" class="age-hint">
    <span>{{ lineupAgeStats.hint }}（共 {{ lineupAgeStats.total }} 套，已丢掉更早的 {{ lineupAgeStats.dropped }} 套）</span>
    <span class="flex-1" />
    <NButton v-if="lineupMaxAge && lineupMaxAge < 14" size="tiny" secondary @click="lineupMaxAge = 14">
      放宽到 14 天
    </NButton>
    <NButton size="tiny" quaternary @click="lineupMaxAge = 0">不限时间</NButton>
  </div>
</template>

<script setup lang="ts">
import { NButton } from 'naive-ui'

import { lineupMaxAge } from './use-lineup-age'
import { useTftData } from './use-tft-data'

const { lineupAgeStats } = useTftData()
</script>

<style scoped>
.age-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid rgba(214, 178, 94, 0.35);
  border-radius: 8px;
  background: rgba(214, 178, 94, 0.06);
  font-size: 12px;
  color: var(--la-gold-1);
}
</style>
