<template>
  <!-- 1.6.109：云顶模式 · 国服头部阵容。五个画师的 top5 物件，圆孔里放主 C；
       悬停 / 选中一套，下面写这套的棋子、羁绊和数据；点一下去云顶页看这套的详情 -->
  <div class="tft-lineups" :style="{ left: `${x}px`, top: `${y}px`, width: `${w}px` }">
    <div class="lab serif sh t1">
      {{ label }}<small v-if="note">{{ note }}</small>
    </div>
    <div class="row">
      <button
        v-for="(l, i) in cells"
        :key="l ? l.id : `e${i}`"
        type="button"
        class="it"
        :class="{ on: l && i === sel }"
        :disabled="!l"
        :title="l ? `${l.rank}. ${l.name}` : ''"
        @mouseenter="l && (sel = i)"
        @focus="l && (sel = i)"
        @click="l && emit('open', l.id)"
      >
        <span class="pic">
          <img
            v-if="l?.carry?.icon"
            class="por"
            :src="l.carry.icon"
            alt=""
            draggable="false"
            decoding="async"
            @error="hide"
          />
          <img
            v-if="obj.top5"
            class="art"
            :src="obj.top5"
            alt=""
            draggable="false"
            decoding="async"
          />
          <em v-if="l" class="tier" :class="`t-${l.tier}`">{{ l.tier }}</em>
        </span>
        <b class="nm sh t1">{{ l ? (l.carry?.name ?? l.name) : '—' }}</b>
        <u class="rk sh t1">{{ l ? ROMAN[i] : '' }}</u>
      </button>
    </div>

    <div
      class="dt"
      :style="{ top: `${detailTop}px` }"
      :class="{ clickable: !!cur }"
      :title="cur ? '查看这套阵容的详情' : ''"
      @click="cur && emit('open', cur.id)"
    >
      <img v-if="obj.link" class="link" :src="obj.link" alt="" draggable="false" decoding="async" />
      <template v-if="cur">
        <div class="hd">
          <em class="tier big" :class="`t-${cur.tier}`">{{ cur.tier }}</em>
          <b class="nmx serif sh t1">{{ cur.name }}</b>
        </div>
        <div class="stat sh t1">{{ cur.stat || '国服高分段统计' }}</div>
        <div class="units">
          <TftUnit v-for="(u, i) in cur.units" :key="i" :unit="u" :size="34" />
        </div>
        <div class="traits">
          <span v-for="(t, i) in cur.traits.slice(0, 4)" :key="i" class="trt">
            <TftTrait :trait="t" :size="20" />
            <small class="sh t1">{{ t.units }} {{ t.name }}</small>
          </span>
        </div>
        <div class="go sh t1">查看阵容详情 ›</div>
      </template>
      <div v-else class="empty sh t1">{{ empty || '暂无阵容数据' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { TFT_LAYOUT } from '@shared/haru/hub-regions/comp'
import type { HubTftLineupRow } from '@shared/haru/hub-tft'
import { computed, ref, watch } from 'vue'

import TftTrait from './tft/TftTrait.vue'
import TftUnit from './tft/TftUnit.vue'
import { ROMAN } from './types'

const props = defineProps<{
  x: number
  y: number
  w: number
  label: string
  note: string
  empty: string
  lineups: HubTftLineupRow[]
  obj: Record<string, string>
}>()
const emit = defineEmits<{ open: [id: string] }>()

const detailTop = TFT_LAYOUT.lineups.detail
const hide = (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden')
const cells = computed<(HubTftLineupRow | null)[]>(() =>
  [0, 1, 2, 3, 4].map((i) => props.lineups[i] ?? null)
)
const sel = ref(0)
watch(
  () => props.lineups.length,
  (n) => {
    if (sel.value >= n) sel.value = 0
  }
)
const cur = computed(() => props.lineups[sel.value] ?? props.lineups[0] ?? null)
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.tft-lineups {
  position: absolute;
  z-index: 6;
  height: 390px;
}
.lab {
  position: static;
  margin-bottom: 4px;
}
.row {
  display: flex;
  justify-content: space-between;
}
.it {
  width: 66px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
}
.it:disabled {
  cursor: default;
}
/* 画布 160×240，头像孔圆心 (80,80)、直径 88（和本版前五同一套物件） */
.pic {
  position: relative;
  display: block;
  width: 66px;
  height: 99px;
  transition: transform 0.2s;
}
.it:not(:disabled):hover .pic,
.it.on .pic {
  transform: translateY(-3px);
}
.por {
  position: absolute;
  z-index: 1;
  left: 15%;
  top: 10%;
  width: 70%;
  height: 46.7%;
  border-radius: 50%;
  border: 2px solid var(--rg-accent2);
  box-sizing: border-box;
  object-fit: cover;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
}
.it.on .por {
  border-color: #fff3c4;
  box-shadow:
    0 0 0 2px var(--rg-accent),
    0 0 14px var(--rg-accent2);
}
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));
}
/* 档位小牌：压在头像右下 */
.tier {
  position: absolute;
  z-index: 2;
  right: 6px;
  top: 38px;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-style: normal;
  font-size: 11px;
  font-weight: 900;
  line-height: 1;
  color: #2a1a06;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  background: linear-gradient(160deg, #fff0b0, #e0a93a);
}
.tier.t-A {
  background: linear-gradient(160deg, #f3d6ff, #a873e6);
}
.tier.t-B {
  background: linear-gradient(160deg, #d2ecff, #5ea6e0);
}
.tier.t-C {
  background: linear-gradient(160deg, #e6e6e6, #9a9a9a);
}
.nm {
  margin-top: 2px;
  font-size: 11.5px;
  color: #fbf3e4;
}
.rk {
  font-size: 10.5px;
  letter-spacing: 1px;
  color: var(--rg-accent2);
}
.it.on .nm {
  color: #fff3c4;
}
/* 选中那套的说明：没有底板，分隔条 + 字 */
.dt {
  position: absolute;
  left: 0;
  right: 0;
}
.dt.clickable {
  cursor: pointer;
}
.link {
  display: block;
  width: 100%;
  height: 20px;
  margin-bottom: 4px;
  object-fit: fill;
}
.hd {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tier.big {
  position: static;
  flex: none;
  width: 24px;
  height: 24px;
  font-size: 14px;
}
.nmx {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  color: #fff6e6;
}
.stat {
  margin: 2px 0 0 32px;
  font-size: 11.5px;
  color: var(--rg-accent2);
}
.units {
  display: flex;
  gap: 5px;
  margin-top: 14px;
  height: 40px;
}
.traits {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  min-width: 0;
  overflow: hidden;
}
.trt {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 3px;
  min-width: 0;
}
.trt small {
  font-size: 11px;
  color: #f4ead9;
}
.go {
  margin-top: 6px;
  font-size: 11px;
  color: var(--rg-accent2);
  opacity: 0.85;
}
.dt.clickable:hover .go {
  opacity: 1;
  text-decoration: underline;
}
.dt .empty {
  margin-top: 8px;
}
</style>
