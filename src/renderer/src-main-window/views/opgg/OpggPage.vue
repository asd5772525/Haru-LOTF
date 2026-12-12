<template>
  <!-- 原 OP.GG 独立窗口，现在作为主窗口里的「英雄数据」页面 -->
  <div class="h-full w-full">
    <OpggView class="mx-auto h-full max-w-[1100px]" />
  </div>
</template>

<script setup lang="ts">
import OpggView from './OpggView.vue'
import { provideOpgg } from './context'

defineOptions({ name: 'OpggPage' })

provideOpgg()
</script>
