<template>
  <!-- 1.6.84：战绩 = 画师的 record 物件，字写在物件中央的干净区；下面一排近十场胜负记号 -->
  <div
    class="rec"
    :class="{ ink: ink === 'dark' }"
    :style="{ left: `${x}px`, top: `${y}px`, width: `${size}px` }"
  >
    <div class="disc" :style="{ height: `${size}px` }">
      <img
        v-if="obj.record"
        class="art"
        :src="obj.record"
        alt=""
        draggable="false"
        decoding="async"
      />
      <!-- 1.6.87：皮尔特沃夫仪表指针：按近十场胜率转（0% 左 70°，100% 右 70°） -->
      <img
        v-if="obj.needle"
        class="needle"
        :src="obj.needle"
        :style="needleStyle"
        alt=""
        draggable="false"
        decoding="async"
      />
      <div class="txt" :style="area">
        <template v-if="has">
          <b class="big serif sh t1"
            >{{ record.wins }}<small>胜</small>{{ losses }}<small>负</small></b
          >
          <u class="sub sh t1">{{ head }} · KDA {{ record.kda }}</u>
        </template>
        <span v-else class="empty sh t1">{{ record.empty || '暂无战绩' }}</span>
      </div>
    </div>
    <div class="strip">
      <i v-for="(g, i) in ten" :key="i" class="g" :class="g === null ? 'n' : g ? 'w' : 'l'">
        <img
          v-if="g !== null && icon(g)"
          :src="icon(g)"
          alt=""
          draggable="false"
          decoding="async"
        />
      </i>
    </div>
    <div v-if="has && record.streak" class="streak sh t1">{{ record.streak }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import type { StageRecord } from './types'

const props = defineProps<{
  x: number
  y: number
  size: number
  record: StageRecord
  obj: Record<string, string>
  ink?: 'dark'
  area?: { top: number; height: number }
}>()

const area = computed(() =>
  props.area ? { top: `${props.area.top}%`, height: `${props.area.height}%` } : undefined
)
const has = computed(() => props.record.total > 0)
const losses = computed(() => props.record.total - props.record.wins)
const head = computed(() =>
  props.record.total && props.record.total !== 10 ? `近${props.record.total}场` : '近十场'
)
/** 最近 10 局，老的在左、最近一局在右；不足补空 */
const ten = computed<(boolean | null)[]>(() =>
  Array.from({ length: 10 }, (_, i) => props.record.games[i] ?? null).reverse()
)
// 指针：图 120×120，轴心约 (51, 90)，针本身向右偏约 18.6°，轴心到针尖约 91px
const NEEDLE_TILT = 18.6
const mounted = ref(false)
onMounted(() => requestAnimationFrame(() => (mounted.value = true)))
const needleDeg = computed(() => {
  if (!mounted.value || !has.value) return -70
  const r = props.record.wins / props.record.total
  return Math.round((r - 0.5) * 140)
})
const needleStyle = computed(() => {
  const n = props.size * 0.21
  return {
    width: `${n}px`,
    height: `${n}px`,
    left: `calc(50% - ${(n * 51) / 120}px)`,
    top: `calc(74% - ${(n * 90) / 120}px)`,
    transform: `rotate(${needleDeg.value - NEEDLE_TILT}deg)`
  }
})
const icon = (win: boolean) => props.obj[win ? 'record-win' : 'record-loss'] ?? ''
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.rec {
  position: absolute;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.disc {
  position: relative;
  width: 100%;
  transition: transform 0.2s;
}
.rec:hover .disc {
  transform: translateY(-2px);
}
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 10px 14px rgba(0, 0, 0, 0.55));
}
.needle {
  position: absolute;
  transform-origin: 42.5% 75%;
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .needle {
    transition: none;
  }
}
/* 干净区：画布 400×400 里的 x110–290、y150–260 */
.txt {
  position: absolute;
  left: 27.5%;
  top: 37.5%;
  width: 45%;
  height: 27.5%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  text-align: center;
}
.big {
  font-size: 24px;
  line-height: 1.1;
  color: #fff6e6;
}
.big small {
  margin: 0 3px 0 1px;
  font-size: 13px;
  color: var(--rg-accent2);
}
.sub {
  font-size: 11px;
  color: #f2e8d8;
  opacity: 0.9;
}
.strip {
  display: flex;
  gap: 2px;
  margin-top: 6px;
}
.g {
  width: 21px;
  height: 21px;
  display: block;
}
.g img {
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
}
.g.l img {
  opacity: 0.8;
}
.g.n {
  border-radius: 50%;
  transform: scale(0.4);
  background: rgba(255, 255, 255, 0.18);
}
.streak {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--rg-accent2);
}
.ink .txt .sh {
  text-shadow: 0 0 6px rgba(255, 244, 220, 0.6);
}
.ink .big {
  color: #2a1c10;
}
.ink .big small {
  color: #7a4a1c;
}
.ink .sub,
.ink .empty {
  color: #3a2a1a;
  opacity: 1;
}
</style>
