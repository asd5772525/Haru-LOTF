<template>
  <div class="client-empty">
    <NIcon class="client-empty__icon"><PlugDisconnected24Regular /></NIcon>
    <div class="client-empty__title">{{ title }}</div>
    <div class="client-empty__desc">打开客户端后会自动连接</div>
    <div v-if="hint" class="client-empty__hint">{{ hint }}</div>
  </div>
</template>

<script setup lang="ts">
import { PlugDisconnected24Regular } from '@vicons/fluent'
import { NIcon } from 'naive-ui'

/** 需要游戏客户端的页面在未连接时显示的居中空状态 */
withDefaults(defineProps<{ title?: string; hint?: string }>(), { title: '还没有连接到游戏客户端' })
</script>

<style scoped>
.client-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 320px;
  text-align: center;
}
.client-empty__icon {
  font-size: 48px;
  color: rgba(212, 175, 55, 0.7);
}
.client-empty__title {
  font-size: 15px;
  font-weight: 700;
  color: #f4ecd6;
}
.client-empty__desc {
  font-size: 13px;
  color: rgba(236, 230, 214, 0.8);
}
.client-empty__hint {
  max-width: 360px;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.74);
}
</style>
