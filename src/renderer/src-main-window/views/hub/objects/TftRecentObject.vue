<template>
  <!-- 1.6.109：云顶模式 · 近五局。上面是画师的 record 物件（写均名），下面五行：
       名次徽记 + 主要羁绊 + 核心棋子（星级 / 装备）+ 时间与队列。没有底板，字直接写在场景上 -->
  <div
    class="tft-recent"
    :class="{ ink: ink === 'dark' }"
    :style="{ left: `${x}px`, top: `${y}px`, width: `${w}px` }"
  >
    <div
      class="disc"
      :style="{ width: `${size}px`, height: `${size}px`, marginLeft: `${(w - size) / 2}px` }"
      title="打开云顶战绩"
      @click="emit('history')"
    >
      <img
        v-if="obj.record"
        class="art"
        :src="obj.record"
        alt=""
        draggable="false"
        decoding="async"
      />
      <div class="txt" :style="areaStyle">
        <template v-if="summary.n">
          <b class="big serif sh t1" :title="`近 ${summary.n} 局平均名次`"
            >{{ summary.avg }}<small>均名</small></b
          >
          <u class="sub sh t1">前四 {{ summary.top4 }}/{{ summary.n }}</u>
        </template>
        <span v-else class="empty sh t1">{{ discEmpty }}</span>
      </div>
    </div>

    <div class="lab serif sh t1" :style="{ marginTop: `${gap}px` }">
      近五局<small v-if="note">{{ note }}</small>
    </div>
    <img v-if="obj.link" class="link" :src="obj.link" alt="" draggable="false" decoding="async" />

    <div v-if="games.length" class="rows">
      <div v-for="g in games" :key="g.id" class="gr" :style="{ height: `${row}px` }">
        <span class="pl" :class="g.tone" :title="`第 ${g.place} 名`">
          <b class="serif">{{ g.place || '-' }}</b>
        </span>
        <div class="gm">
          <div class="l1">
            <TftTrait v-for="(t, i) in g.traits.slice(0, 3)" :key="i" :trait="t" :size="17" />
            <span class="tn sh t1">{{ traitLine(g) }}</span>
            <u class="ago sh">{{ g.ago }}</u>
          </div>
          <div class="l2">
            <TftUnit v-for="(u, i) in g.units" :key="i" :unit="u" :size="28" />
            <span class="q sh t1">{{ g.level ? `${g.level}级 · ` : '' }}{{ g.queue }}</span>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="none sh t1">{{ empty || '暂无云顶对局' }}</div>
  </div>
</template>

<script setup lang="ts">
import { TFT_LAYOUT } from '@shared/haru/hub-regions/comp'
import type { HubTftGameRow } from '@shared/haru/hub-tft'
import { computed } from 'vue'

import TftTrait from './tft/TftTrait.vue'
import TftUnit from './tft/TftUnit.vue'
import type { StageTft } from './types'

const props = defineProps<{
  x: number
  y: number
  w: number
  games: HubTftGameRow[]
  summary: StageTft['summary']
  empty: string
  note: string
  obj: Record<string, string>
  ink?: 'dark'
  area?: { top: number; height: number }
}>()
const emit = defineEmits<{ history: [] }>()

const size = TFT_LAYOUT.record.size
const row = TFT_LAYOUT.games.row
/** 物件底到「近五局」标题的距离，让五行正好从 games.y 开始 */
const gap = TFT_LAYOUT.games.y - TFT_LAYOUT.record.y - size - 40
const areaStyle = computed(() =>
  props.area ? { top: `${props.area.top}%`, height: `${props.area.height}%` } : undefined
)
/** 物件中央地方小，长的说明只写在下面 */
const discEmpty = computed(() =>
  props.empty && props.empty.length <= 6 ? props.empty : '暂无对局'
)
const traitLine = (g: HubTftGameRow) => {
  const t = g.traits[0]
  return t ? `${t.units} ${t.name}` : '—'
}
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.tft-recent {
  position: absolute;
  z-index: 6;
}
.disc {
  position: relative;
  cursor: pointer;
  transition: transform 0.2s;
}
.disc:hover {
  transform: translateY(-2px);
}
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 10px 14px rgba(0, 0, 0, 0.55));
}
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
  gap: 1px;
  text-align: center;
}
.big {
  font-size: 25px;
  line-height: 1.05;
  color: #fff6e6;
}
.big small {
  margin-left: 3px;
  font-size: 12px;
  color: var(--rg-accent2);
}
.sub {
  font-size: 11px;
  color: #f2e8d8;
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
.ink .txt .empty {
  color: #3a2a1a;
}
.lab {
  position: static;
}
.link {
  display: block;
  width: 100%;
  height: 20px;
  margin: 2px 0 0;
  object-fit: fill;
}
.rows {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
}
.gr {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
/* 行间一道淡淡的城邦色细线（不是底板） */
.gr + .gr::before {
  content: '';
  position: absolute;
  left: 48px;
  right: 0;
  top: 0;
  height: 1px;
  background: linear-gradient(90deg, var(--rg-accent2), transparent 85%);
  opacity: 0.28;
}
/* 名次徽记：盾形六边，第一金、第二银、三四铜、其余灰 */
.pl {
  position: relative;
  flex: none;
  width: 38px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 0, 100% 18%, 100% 72%, 50% 100%, 0 72%, 0 18%);
  background: #0b0906;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.6));
}
.pl::before {
  content: '';
  position: absolute;
  inset: 2px;
  clip-path: polygon(50% 0, 100% 18%, 100% 72%, 50% 100%, 0 72%, 0 18%);
  background: var(--pg);
}
.pl b {
  position: relative;
  font-size: 21px;
  line-height: 1;
  font-weight: 900;
  color: var(--pi);
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
}
.pl.gold {
  --pg: linear-gradient(170deg, #fff1b0 0, #f2c14e 38%, #a8741a 100%);
  --pi: #3b2506;
}
.pl.silver {
  --pg: linear-gradient(170deg, #ffffff 0, #cdd6df 40%, #7d8893 100%);
  --pi: #1f2a35;
}
.pl.bronze {
  --pg: linear-gradient(170deg, #f7c9a0 0, #c4814f 42%, #7a4626 100%);
  --pi: #2e1608;
}
.pl.grey {
  --pg: linear-gradient(170deg, #6d7278 0, #474c52 50%, #2c3035 100%);
  --pi: #e1e4e8;
}
.pl.grey b {
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
}
.gm {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.l1,
.l2 {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
.l2 {
  gap: 4px;
  height: 28px;
}
.tn {
  flex: 1;
  min-width: 0;
  margin-left: 4px;
  font-size: 12px;
  color: #fbf3e4;
}
.ago {
  flex: none;
  font-size: 11px;
  color: var(--rg-accent2);
}
.q {
  flex: 1;
  min-width: 0;
  margin-left: 6px;
  font-size: 11px;
  text-align: right;
  color: #e6dccb;
  opacity: 0.85;
}
.none {
  margin-top: 14px;
  font-size: 12px;
  opacity: 0.8;
}
</style>
