<template>
  <!-- 1.6.81：改用共用空状态（未连接插画） -->
  <EmptyState kind="disconnected" :title="title" :desc="hint || '打开客户端后会自动连接'" class="client-empty" />
</template>

<script setup lang="ts">
import EmptyState from '@renderer-shared/components/EmptyState.vue'

/** 需要游戏客户端的页面在未连接时显示的居中空状态 */
withDefaults(defineProps<{ title?: string; hint?: string }>(), { title: '还没有连接到游戏客户端' })
</script>

<style scoped>
.client-empty {
  min-height: 320px;
}
</style>
