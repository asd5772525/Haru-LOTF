<template>
  <!-- 1.6.84：本版前五 = 五个画师的 top5 物件，头像放进物件上的圆孔 -->
  <div class="t5" :style="{ left: `${x}px`, top: `${y}px`, width: `${w}px` }">
    <div class="lab serif sh t1">{{ label }}</div>
    <div class="row">
      <button
        v-for="(c, i) in cells"
        :key="c ? c.id : `e${i}`"
        type="button"
        class="it"
        :disabled="!c"
        :title="c ? `${i + 1}. ${c.name} · 胜率 ${c.wr}` : ''"
        @click="c && emit('open', c.id)"
      >
        <span class="pic">
          <img v-if="c?.icon" class="por" :src="c.icon" alt="" draggable="false" decoding="async" />
          <img
            v-if="obj.top5"
            class="art"
            :src="obj.top5"
            alt=""
            draggable="false"
            decoding="async"
          />
        </span>
        <b class="nm sh t1">{{ c ? c.name : '—' }}</b>
        <u class="wr sh t1">{{ c ? c.wr : '' }}</u>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { StageChamp } from './types'

const props = defineProps<{
  x: number
  y: number
  w: number
  label: string
  items: StageChamp[]
  obj: Record<string, string>
}>()
const emit = defineEmits<{ open: [id: number] }>()
const cells = computed<(StageChamp | null)[]>(() =>
  [0, 1, 2, 3, 4].map((i) => props.items[i] ?? null)
)
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.t5 {
  position: absolute;
  z-index: 6;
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
/* 画布 160×240，头像孔圆心 (80,80)、直径 88 */
.pic {
  position: relative;
  display: block;
  width: 66px;
  height: 99px;
  transition: transform 0.2s;
}
.it:not(:disabled):hover .pic {
  transform: translateY(-3px);
}
.por {
  /* 1.6.89：头像压在物件上面、比孔大一圈（原来缩在孔里看不清） */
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
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));
}
.nm {
  margin-top: 2px;
  font-size: 11.5px;
  color: #fbf3e4;
}
.wr {
  font-size: 11px;
  color: var(--rg-accent2);
}
</style>
