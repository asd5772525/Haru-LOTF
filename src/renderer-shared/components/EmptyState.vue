<template>
  <!-- 1.6.81：共用空状态（未连接 / 暂无数据 / 加载失败），插画来自美术包，文字单行省略 -->
  <div class="es" :class="`es--${size}`" role="status">
    <img class="es__img" :src="IMAGES[kind]" alt="" draggable="false" />
    <div class="es__title" :title="title">{{ title }}</div>
    <div v-if="desc" class="es__desc" :title="desc">{{ desc }}</div>
    <div v-if="$slots.default" class="es__act"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import disconnected from '@renderer-shared/assets/empty/disconnected.webp'
import loadfailed from '@renderer-shared/assets/empty/loadfailed.webp'
import nodata from '@renderer-shared/assets/empty/nodata.webp'

export type EmptyKind = 'disconnected' | 'nodata' | 'loadfailed'

const IMAGES: Record<EmptyKind, string> = { disconnected, nodata, loadfailed }

withDefaults(
  defineProps<{ kind?: EmptyKind; title: string; desc?: string; size?: 'md' | 'sm' }>(),
  { kind: 'nodata', size: 'md' }
)
</script>

<style scoped>
.es {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 16px 12px;
  min-width: 0;
  text-align: center;
}
.es__img {
  width: 240px;
  height: 160px;
  object-fit: contain;
  margin-bottom: 4px;
  pointer-events: none;
}
.es--sm .es__img {
  width: 150px;
  height: 100px;
}
.es__title,
.es__desc {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.es__title {
  font-size: 14px;
  font-weight: 700;
  color: var(--la-text-1);
}
.es__desc {
  font-size: 12px;
  color: var(--la-text-2);
}
.es__act {
  margin-top: 6px;
  display: flex;
  gap: 8px;
}
</style>
