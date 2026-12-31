<template>
  <!-- 「高级」折叠组：默认收起；搜索命中里面的设置时自动展开 -->
  <section class="settings-adv" :class="{ 'is-open': open }">
    <button type="button" class="settings-adv__head" @click="setAdvancedOpen(id, !open)">
      <span class="settings-adv__chev">{{ open ? '▾' : '▸' }}</span>
      <span class="settings-adv__title">{{ title }}</span>
      <span class="settings-adv__summary">{{ summary }}</span>
      <span class="settings-adv__hint">{{ open ? '收起' : '高级 · 默认收起' }}</span>
    </button>
    <div v-if="open" class="settings-adv__body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { setAdvancedOpen, settingsNav } from './settings-nav'

const props = defineProps<{ id: string; title?: string; summary?: string }>()
const open = computed(() => settingsNav.openAdvanced.has(props.id))
</script>

<style scoped>
.settings-adv {
  border-radius: 10px;
  border: 1px solid rgba(200, 170, 110, 0.14);
  background: rgba(255, 255, 255, 0.02);
}
.settings-adv__head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}
.settings-adv__chev {
  color: var(--la-gold-2, var(--la-gold, #c8aa6e));
  width: 10px;
}
.settings-adv__title {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}
.settings-adv__summary {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.6);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.settings-adv__hint {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.45);
  white-space: nowrap;
}
.settings-adv__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 0 0 12px;
}
</style>
