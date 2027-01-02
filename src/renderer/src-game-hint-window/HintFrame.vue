<template>
  <!-- 1.6.104：卡片框的共用层 —— 主图 + 装饰件（角件 / 图标 / CSS 纹理），摆放全部来自城邦令牌。
       多根节点：这些元素仍是 .card 的直接子元素，城邦样式里的 `> .bg` 等选择器照旧生效 -->
  <div v-if="main" class="bg" :style="{ backgroundImage: `url(${main})` }" />
  <template v-for="(d, i) in items" :key="i">
    <img v-if="d.src" class="d" :class="d.cls" :src="d.src" :style="d.style" />
    <div v-else class="d-css" :class="d.cls" :style="d.style" />
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { placeStyle } from './hint-frame'
import type { HintDecor } from './hint-types'

const props = defineProps<{
  /** 城邦主图（指挥台 layer 背景） */
  main: string | null
  decor: HintDecor[]
  /** 素材编号 → 图片地址（当前城邦） */
  asset: (name: string) => string | null
}>()

const items = computed(() =>
  props.decor.map((d) => ({
    cls: d.cls,
    src: d.a ? props.asset(d.a) : null,
    style: placeStyle(d.at)
  }))
)
</script>
