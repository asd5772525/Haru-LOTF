<template>
  <NTooltip :disabled="!champion" placement="top">
    <template #trigger>
      <div
        class="relative shrink-0 overflow-hidden rounded"
        :style="{ width: `${size}px`, height: `${size}px`, outline: `2px solid ${costColor}` }"
      >
        <img
          v-if="champion?.image"
          :src="champion.image"
          class="h-full w-full object-cover"
          loading="lazy"
          draggable="false"
        />
        <div
          v-else
          class="flex h-full w-full items-center justify-center bg-black/30 text-[10px] text-white/70"
        >
          {{ fallback }}
        </div>
        <div
          v-if="star && star > 1"
          class="absolute top-0 right-0 rounded-bl bg-black/60 px-0.5 text-[10px] leading-tight text-yellow-300"
        >
          {{ '★'.repeat(star) }}
        </div>
      </div>
    </template>
    <div class="text-xs">
      <div class="font-bold">{{ champion?.name }}（{{ champion?.cost }} 费）</div>
      <div>{{ [champion?.races, champion?.jobs].filter(Boolean).join(' / ') }}</div>
    </div>
  </NTooltip>
</template>

<script setup lang="ts">
import type { TftChess } from '@shared/tft/tencent-data'
import { NTooltip } from 'naive-ui'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ champion?: TftChess | null; fallback?: string; size?: number; star?: number }>(),
  { size: 40, fallback: '?' }
)

const COST_COLORS: Record<number, string> = {
  1: '#9aa4af',
  2: '#1bc660',
  3: '#0b8bd6',
  4: '#c440da',
  5: '#ffb93b'
}

const costColor = computed(() => COST_COLORS[props.champion?.cost ?? 0] ?? '#666')
</script>
