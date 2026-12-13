<template>
  <CopyButton
    :label="isOverlay(name) ? '小窗阵容 ✓' : '设为小窗阵容'"
    done-label="已设为小窗 ✓"
    :action="run"
  />
</template>

<script setup lang="ts">
import type { TftLineup } from '@shared/tft/tencent-data'
import { computed } from 'vue'

import CopyButton from './CopyButton.vue'
import { useOverlay } from './use-overlay'

/** 「设为小窗阵容」：给置顶小窗用（Alt+Shift+T 开关），只显示，不读游戏 */
const props = defineProps<{
  lineup?: TftLineup
  heroIds?: string[]
  title?: string
  images?: string[]
}>()

const { setOverlay, setOverlayFromHeroes, isOverlay } = useOverlay()
const name = computed(() => props.lineup?.name ?? props.title ?? '')

const run = () =>
  props.lineup
    ? setOverlay(props.lineup)
    : setOverlayFromHeroes(props.title ?? '我的阵容', props.heroIds ?? [], props.images ?? [])
</script>
