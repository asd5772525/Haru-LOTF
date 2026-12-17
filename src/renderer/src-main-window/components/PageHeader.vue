<template>
  <!--
    统一页头（1.6.36）：二级导航。
    一级 = 顶栏世界（胶囊 + 下划线）；二级 = 这里（13px 600，金下划线，高 40，左边距 24，不带图标，右侧放页面操作）；
    三级 = 页面里的 .la-segmented（描边分段，选中浅金底）。实心金只留给主按钮。
  -->
  <nav class="haru-subnav page-header" role="tablist">
    <div v-if="$slots.lead" class="page-header__lead"><slot name="lead" /></div>
    <button
      v-for="t in tabs"
      :key="t.key"
      type="button"
      role="tab"
      class="haru-subnav__tab"
      :class="{ 'is-on': modelValue === t.key, 'is-disabled': t.disabled }"
      :aria-selected="modelValue === t.key"
      :disabled="t.disabled"
      v-tip="t.tip ?? null"
      @click="$emit('update:modelValue', t.key)"
    >
      {{ t.name }}
      <span v-if="t.badge" class="page-header__badge" :class="{ 'is-live': t.live }">{{ t.badge }}</span>
    </button>
    <span v-if="hint" class="haru-subnav__hint">{{ hint }}</span>
    <div v-if="$slots.actions" class="haru-subnav__actions"><slot name="actions" /></div>
  </nav>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'

export interface PageHeaderTab {
  key: string
  name: string
  /** 标签后的小数字 / 小字（如「3」「进行中」） */
  badge?: string | number | null
  /** badge 用青色（进行中） */
  live?: boolean
  tip?: string
  disabled?: boolean
}

defineProps<{
  tabs: PageHeaderTab[]
  modelValue: string
  hint?: string
}>()

defineEmits<{ 'update:modelValue': [key: string] }>()
</script>

<style scoped>
.page-header {
  align-items: stretch;
}
.page-header__lead {
  display: flex;
  align-items: center;
  margin-right: 12px;
  padding-right: 12px;
  border-right: 1px solid var(--la-hairline);
  min-width: 0;
}
.page-header__badge {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: var(--la-fs-xs);
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  color: var(--la-gold-1);
  background: var(--la-gold-soft);
}
.page-header__badge.is-live {
  color: var(--la-teal);
  background: var(--la-teal-bg);
}
.haru-subnav__tab.is-disabled {
  cursor: not-allowed;
  color: var(--la-text-3);
}
</style>
