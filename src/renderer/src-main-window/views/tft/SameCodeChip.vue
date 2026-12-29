<template>
  <!-- 相同阵容码折叠（1.6.35）：「另有 N 个相同阵容码」，点开看其它来源 / 作者 / 日期；不删除任何阵容 -->
  <button
    v-if="part === 'chip'"
    type="button"
    class="scc__chip"
    :class="{ 'is-open': open }"
    v-tip="'这些阵容的阵容码（或英雄）完全相同，只显示评级最高 / 最新的一个；点开看其它来源'"
    @click.stop="open = !open"
  >
    另有 {{ items.length }} 个相同阵容码 {{ open ? '▴' : '▾' }}
  </button>
  <div v-else-if="open" class="scc__list" @click.stop>
    <div v-for="it in items" :key="it.key" class="scc__row">
      <span v-if="it.quality" class="scc__q">{{ it.quality }}</span>
      <span class="scc__name" :title="it.name">{{ it.name }}</span>
      <LineupSourceLine
        class="scc__src"
        :author="it.author"
        :at="it.at"
        :at-label="it.atLabel ?? ''"
        :url="it.url ?? null"
        :check-stale="false"
      />
      <button v-if="selectable" type="button" class="scc__go" @click="emit('select', it.key)">
        看这个
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vTip } from '@renderer-shared/components/haru-hints/tip'

import LineupSourceLine from './LineupSourceLine.vue'

export interface SameCodeItem {
  key: string
  name: string
  quality?: string
  author?: string
  at?: string | number | null
  atLabel?: string
  url?: string | null
}

defineProps<{ items: SameCodeItem[]; part: 'chip' | 'list'; selectable?: boolean }>()
const emit = defineEmits<{ select: [key: string] }>()
/** 父组件持有展开状态：同一组的 chip 和列表放在卡片的不同位置 */
const open = defineModel<boolean>('open', { default: false })
</script>

<style scoped>
.scc__chip {
  flex-shrink: 0;
  padding: 0 7px;
  border-radius: 9px;
  border: 1px solid rgba(200, 170, 110, 0.35);
  background: rgba(200, 170, 110, 0.06);
  color: #f1dc9a;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.scc__chip:hover,
.scc__chip.is-open {
  border-color: rgba(200, 170, 110, 0.6);
}
.scc__list {
  margin-top: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px dashed rgba(200, 170, 110, 0.25);
  background: rgba(0, 0, 0, 0.18);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.scc__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
}
.scc__q {
  min-width: 24px;
  padding: 0 4px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  color: #1a1405;
  background: linear-gradient(180deg, #f3d27a, #b8901f);
}
.scc__name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.scc__src {
  min-width: 0;
  flex: 1;
}
.scc__go {
  border: 0;
  background: transparent;
  color: #ecd8a8;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
</style>
