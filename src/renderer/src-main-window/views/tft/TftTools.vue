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
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import EconomyCalc from './EconomyCalc.vue'
import ItemsTraits from './ItemsTraits.vue'
import RollCalculator from './RollCalculator.vue'
import TeamCodeTool from './TeamCodeTool.vue'
import VisionTrainer from './VisionTrainer.vue'

const tools = [
  { key: 'code', name: '阵容码解析 / 生成', component: TeamCodeTool },
  { key: 'roll', name: '追三概率', component: RollCalculator },
  { key: 'economy', name: '升级与利息', component: EconomyCalc },
  { key: 'reference', name: '装备与羁绊', component: ItemsTraits },
  { key: 'vision', name: '识别训练', component: VisionTrainer }
] as const

type ToolKey = (typeof tools)[number]['key']
const route = useRoute()
const current = ref<ToolKey>('code')
// 旧地址 /tft/reference 等跳转过来时带 ?tool=
watch(
  () => route.query.tool,
  (t) => {
    if (typeof t === 'string' && tools.some((x) => x.key === t)) current.value = t as ToolKey
  },
  { immediate: true }
)
const active = computed(() => tools.find((t) => t.key === current.value)!.component)
</script>
