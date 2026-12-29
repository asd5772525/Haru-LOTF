<template>
  <!-- 1.6.80：对局内提示卡片。每个城邦一个组件（regions/<key>.vue），只加载当前城邦那一个；
       共用结构和逻辑在 HintCard.vue。加城邦：regions 下加一个同名文件即可。 -->
  <component :is="current" />
</template>

<script setup lang="ts">
import { useGameHintWindowStore } from '@renderer-shared/shards/window-manager/store'
import { isRegionKey } from '@shared/haru/hub-regions'
import { type Component, computed, defineAsyncComponent } from 'vue'

const store = useGameHintWindowStore()

const LOADERS = import.meta.glob<{ default: Component }>('./regions/*.vue')
const REGIONS: Record<string, Component> = {}
for (const [path, load] of Object.entries(LOADERS)) {
  const key = path.match(/\/(\w+)\.vue$/)?.[1]
  if (key) REGIONS[key] = defineAsyncComponent(load)
}

const current = computed(() => {
  const k = store.settings.region
  return REGIONS[isRegionKey(k) ? k : 'noxus'] ?? REGIONS.noxus
})
</script>

<style>
html,
body,
#app {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
  user-select: none;
  font-family: 'Microsoft YaHei', system-ui, sans-serif;
}
</style>
