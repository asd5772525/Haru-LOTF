<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto w-full max-w-[960px] px-6 py-5">
        <GameflowInProcess />
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import { NScrollbar } from 'naive-ui'

import GameflowInProcess from './GameflowInProcess.vue'
</script>
