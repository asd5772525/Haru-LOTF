<template>
  <!-- 1.6.81 核心装备：主 C 的装备（最多 3 件），名字在悬停 -->
  <div class="ci">
    <img
      v-for="(e, i) in items.slice(0, 3)"
      :key="i"
      :src="equipByKey.get(e)?.image"
      :title="equipByKey.get(e)?.name ?? e"
      alt=""
      loading="lazy"
      draggable="false"
    />
  </div>
</template>

<script setup lang="ts">
import { useTftData } from '../use-tft-data'

defineProps<{ items: string[] }>()
const { equipByKey } = useTftData()
</script>

<style scoped>
.ci {
  display: flex;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}
.ci img {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border-radius: 3px;
  box-shadow: 0 0 0 1px rgba(200, 170, 110, 0.4);
  background: #111827;
}
</style>
