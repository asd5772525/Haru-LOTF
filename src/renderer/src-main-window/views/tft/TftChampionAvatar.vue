<template>
      <div
        v-tip="tipValue"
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
        <!-- 本版本强弱（国服云顶版本公告） -->
        <div
          v-if="patch && patch.dir !== 'adjust' && !noPatch && px >= 24"
          class="patch-badge"
          :class="patch.dir"
          :style="{ fontSize: px < 32 ? '9px' : '10px' }"
        >
          {{ patch.dir === 'buff' ? '强' : '弱' }}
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

<script setup lang="ts">
import type { TftChess } from '@shared/tft/tencent-data'
import { vTip } from '@renderer-shared/components/haru-hints/tip'
import { patchTipText, useTftPatch } from './use-tft-patch'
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
    /** 不显示本版本强弱角标 */
    noPatch?: boolean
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

const { byChessId, version } = useTftPatch()
const patch = computed(() => (props.champion ? byChessId.value.get(props.champion.chessId) : undefined))

const tipValue = computed(() => {
  const c = props.champion
  if (!c) return null
  const traits = [c.races, c.jobs].filter(Boolean).join(' / ')
  return {
    title: `${c.name}（${c.cost} 费）${props.carry ? ' · 主C/核心' : ''}`,
    body: patch.value ? `${traits}\n${patchTipText(patch.value, version.value)}` : traits,
    placement: 'top' as const
  }
})

const costColor = computed(() => COST_COLORS[props.champion?.cost ?? 0] ?? '#666')
const px = computed(() => (props.carry ? props.size + 4 : props.size))
</script>

<style scoped>
.patch-badge {
  position: absolute;
  left: 0;
  top: 0;
  padding: 0 2px;
  line-height: 12px;
  font-weight: 800;
  color: #111;
  border-bottom-right-radius: 4px;
  pointer-events: none;
}
.patch-badge.buff {
  background: #4fd1a5;
}
.patch-badge.nerf {
  background: #e85a5a;
  color: #fff;
}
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
