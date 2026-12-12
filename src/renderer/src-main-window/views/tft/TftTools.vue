<template>
  <div class="flex h-full w-full flex-col">
    <div class="mx-auto mt-4 flex w-full max-w-[980px] px-6">
      <div class="la-segmented">
        <button
          v-for="t in tools"
          :key="t.key"
          class="la-segmented__item"
          :class="{ 'is-active': current === t.key }"
          @click="current = t.key"
        >
          {{ t.name }}
        </button>
      </div>
    </div>
    <div class="min-h-0 flex-1">
      <KeepAlive>
        <component :is="active" />
      </KeepAlive>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import EconomyCalc from './EconomyCalc.vue'
import RollCalculator from './RollCalculator.vue'
import TeamCodeTool from './TeamCodeTool.vue'

const tools = [
  { key: 'code', name: '阵容码解析 / 生成', component: TeamCodeTool },
  { key: 'roll', name: '追三概率', component: RollCalculator },
  { key: 'economy', name: '升级与利息', component: EconomyCalc }
] as const

const current = ref<(typeof tools)[number]['key']>('code')
const active = computed(() => tools.find((t) => t.key === current.value)!.component)
</script>
