<template>
  <NTooltip :disabled="!champion" placement="top">
    <template #trigger>
      <div
        class="tft-avatar relative shrink-0 overflow-hidden rounded"
        :class="{ 'is-carry': carry }"
        :style="{
          width: `${px}px`,
          height: `${px}px`,
          outline: `2px solid ${costColor}`
        }"
      >
        <img
          v-if="champion?.image && failedSrc !== champion.image"
          :src="champion.image"
          @error="failedSrc = champion.image"
          class="h-full w-full object-cover"
          loading="lazy"
          draggable="false"
        />
        <div
          v-else
          class="flex h-full w-full items-center justify-center bg-black/30 text-[10px] text-white/70"
        >
          {{ champion?.name ? champion.name.slice(0, 2) : fallback }}
        </div>
        <div
          v-if="star && star > 1"
          class="absolute top-0 right-0 rounded-bl bg-black/60 px-0.5 text-[10px] leading-tight text-yellow-300"
        >
          {{ '★'.repeat(star) }}
        </div>
        <!-- 费用角标：数字 + 颜色，色弱也能分辨 -->
        <div
          v-if="champion?.cost && !hideCost"
          class="cost-badge"
          :style="{ fontSize: px < 30 ? '9px' : '10px' }"
          :aria-label="`${champion.cost} 费`"
        >
          {{ champion.cost }}
        </div>
      </div>
    </template>
    <div class="text-xs">
      <div class="font-bold">
        {{ champion?.name }}（{{ champion?.cost }} 费）<span v-if="carry" class="text-[#f3d98b]">
          · 主C/核心</span
        >
      </div>
      <div>{{ [champion?.races, champion?.jobs].filter(Boolean).join(' / ') }}</div>
    </div>
  </NTooltip>
</template>

<script setup lang="ts">
import type { TftChess } from '@shared/tft/tencent-data'
import { NTooltip } from 'naive-ui'
import { computed, ref } from 'vue'

// 腾讯图库偶尔缺某个棋子的头像：加载失败就显示名字，不留空白框
const failedSrc = ref('')

const props = withDefaults(
  defineProps<{
    champion?: TftChess | null
    fallback?: string
    size?: number
    star?: number
    /** 主C / 核心棋子：略大一圈并带金色光圈 */
    carry?: boolean
    hideCost?: boolean
  }>(),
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
const px = computed(() => (props.carry ? props.size + 4 : props.size))
</script>

<style scoped>
.tft-avatar.is-carry {
  box-shadow:
    0 0 0 2px #1a1408,
    0 0 10px 3px rgba(240, 200, 80, 0.7);
}
.cost-badge {
  position: absolute;
  right: 0;
  bottom: 0;
  min-width: 12px;
  padding: 0 2px;
  line-height: 12px;
  font-weight: 700;
  text-align: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.8);
  border-top-left-radius: 4px;
  pointer-events: none;
}
</style>
