<template>
  <!--
    1.6.35 角标规则：头像中心 70% 不放任何东西。
    - 费用：2px 边框 = 费用色；≥30px 且不按费用分组时右下角再挂一个 13px 数字（半透明底，圆心落在角上）
    - 本版本强/弱：右上角圆点（青 ▲ / 红 ▼），<32px 变 8px 纯色点，文字在悬停提示里
    - 星级：头像下方 8px 金色 ★（starRow 时这一行留位，整行没人有星就不留）
    - 主C：框外金光 + 头顶一道金线
    - 下方插槽：装备 / 数量等，一律在头像下面
  -->
  <div class="tav" :class="{ 'is-carry': carry }" :style="{ width: `${px}px` }">
    <div
      v-tip="tipValue"
      class="tav__box"
      :style="{ width: `${px}px`, height: `${px}px`, '--cc': costColor }"
    >
      <div class="tav__face">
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
      </div>
      <span
        v-if="patch && patch.dir !== 'adjust' && !noPatch"
        class="tav__pd"
        :class="[patch.dir, { sm: px < 32 }]"
        :aria-label="patch.dir === 'buff' ? '本版本加强' : '本版本削弱'"
        >{{ px < 32 ? '' : patch.dir === 'buff' ? '▲' : '▼' }}</span
      >
      <span
        v-if="showCostNumber"
        class="tav__cn"
        :aria-label="`${champion!.cost} 费`"
        >{{ champion!.cost }}</span
      >
    </div>
    <div v-if="starVisible" class="tav__pips" :class="{ 'is-empty': !(star && star > 1) }">
      {{ star && star > 1 ? '★'.repeat(star) : '★' }}
    </div>
    <slot />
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
    /** 主C / 核心棋子：略大一圈、框外金光 + 头顶金线 */
    carry?: boolean
    /** 不显示费用数字（只留边框色） */
    hideCost?: boolean
    /** 列表本身已按费用分组：只用边框色 */
    costGrouped?: boolean
    /** 不显示本版本强弱 */
    noPatch?: boolean
    /** 星级行留位（同一行里有人有星时传 true，让头像对齐；没人有星时不传） */
    starRow?: boolean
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
  const star = props.star && props.star > 1 ? ` · ${props.star} 星` : ''
  return {
    title: `${c.name}（${c.cost} 费）${props.carry ? ' · 主C/核心' : ''}${star}`,
    body: patch.value ? `${traits}\n${patchTipText(patch.value, version.value)}` : traits,
    placement: 'top' as const
  }
})

const costColor = computed(() => COST_COLORS[props.champion?.cost ?? 0] ?? '#555')
const px = computed(() => (props.carry ? props.size + 4 : props.size))
const showCostNumber = computed(
  () => !!props.champion?.cost && !props.hideCost && !props.costGrouped && px.value >= 30
)
const starVisible = computed(() => props.starRow || (!!props.star && props.star > 1))
</script>

<style scoped>
.tav {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
}
.tav__box {
  position: relative;
  flex-shrink: 0;
}
.tav__face {
  width: 100%;
  height: 100%;
  border-radius: 5px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 0 0 2px var(--cc, #555);
}
.tav.is-carry .tav__face {
  box-shadow:
    0 0 0 2px var(--cc),
    0 0 0 3.5px #1a1408,
    0 0 10px 4px rgba(240, 200, 80, 0.55);
}
.tav.is-carry .tav__box::before {
  content: '';
  position: absolute;
  left: 20%;
  right: 20%;
  top: -6px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, #f7e3a3, transparent);
  z-index: 2;
  pointer-events: none;
}
/* 费用数字：右下角挂角，一半在头像外 */
.tav__cn {
  position: absolute;
  right: -5px;
  bottom: -5px;
  width: 13px;
  height: 13px;
  border-radius: 4px;
  font-size: 9.5px;
  line-height: 13px;
  font-weight: 800;
  text-align: center;
  color: #fff;
  background: rgba(12, 12, 14, 0.72);
  box-shadow: 0 0 0 1px var(--cc);
  backdrop-filter: blur(2px);
  z-index: 2;
  pointer-events: none;
}
/* 强弱：右上角圆点，圆心在角上 */
.tav__pd {
  position: absolute;
  right: -5px;
  top: -5px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 7px;
  line-height: 1;
  font-weight: 900;
  color: #0b0b0d;
  box-shadow: 0 0 0 1.5px #0b0b0d;
  z-index: 2;
  pointer-events: none;
}
.tav__pd.buff {
  background: #3fd0c2;
}
.tav__pd.nerf {
  background: #ff6b6b;
  color: #2a0507;
}
.tav__pd.sm {
  width: 8px;
  height: 8px;
  right: -3px;
  top: -3px;
  font-size: 0;
}
/* 星级：头像下方 8px 金色小星 */
.tav__pips {
  margin-top: 5px;
  height: 8px;
  font-size: 8px;
  line-height: 8px;
  letter-spacing: -0.5px;
  color: #f7d04b;
  text-shadow: 0 0 3px rgba(247, 208, 75, 0.5);
  white-space: nowrap;
  pointer-events: none;
}
.tav__pips.is-empty {
  visibility: hidden;
}
</style>
