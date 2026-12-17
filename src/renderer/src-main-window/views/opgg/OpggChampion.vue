<template>
  <!-- 英雄出装：1.6.35 起只做大乱斗，整页就是新的出装面板（选人页「英雄出装 · 海克斯搭配」也是它） -->
  <NScrollbar class="h-full">
    <AramBuildPanel />
  </NScrollbar>
</template>

<script setup lang="ts">
import { NScrollbar } from 'naive-ui'

import AramBuildPanel from './widgets/AramBuildPanel.vue'
</script>
