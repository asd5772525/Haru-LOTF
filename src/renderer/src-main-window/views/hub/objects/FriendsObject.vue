<template>
  <!-- 1.6.84：在线好友 = 画师的 friend 物件，头像放进中间的圆孔 -->
  <div class="fr" :style="{ left: `${x}px`, top: `${y}px`, width: `${w}px` }">
    <div class="lab serif sh t1">
      {{ label }}<small v-if="connected && friends.length">在线 {{ friends.length }}</small>
    </div>
    <div v-if="shown.length" class="row">
      <div v-for="f in shown" :key="f.id" class="it" :title="`${f.name} · ${f.status}`">
        <span class="pic">
          <img v-if="f.icon" class="por" :src="f.icon" alt="" draggable="false" decoding="async" />
          <img
            v-if="obj.friend"
            class="art"
            :src="obj.friend"
            alt=""
            draggable="false"
            decoding="async"
          />
        </span>
        <b class="nm sh t1">{{ f.name }}</b>
        <u class="st sh t1" :class="f.tone">{{ f.status }}</u>
      </div>
    </div>
    <div v-else class="empty sh">{{ connected ? '暂无在线好友' : '连上客户端后显示' }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { StageFriend } from './types'

const props = defineProps<{
  x: number
  y: number
  w: number
  label: string
  friends: StageFriend[]
  connected: boolean
  obj: Record<string, string>
}>()
const shown = computed(() => props.friends.slice(0, 4))
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.fr {
  position: absolute;
  z-index: 6;
}
.lab {
  position: static;
  margin-bottom: 4px;
}
.row {
  display: flex;
  gap: 6px;
}
.it {
  width: 78px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
/* 画布 120×120，头像孔圆心 (60,60)、直径 64 */
.pic {
  position: relative;
  display: block;
  width: 68px;
  height: 68px;
}
.por {
  /* 1.6.89：头像压在物件上面、比孔大一圈 */
  position: absolute;
  z-index: 1;
  left: 18%;
  top: 18%;
  width: 64%;
  height: 64%;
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
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.55));
}
.nm {
  margin-top: 2px;
  font-size: 11.5px;
  color: #fbf3e4;
}
.st {
  font-size: 10.5px;
  color: #9fe6a0;
}
.st.warn {
  color: #ffcf6a;
}
.st.off {
  color: #b8b0a4;
}
.empty {
  margin-top: 10px;
}
</style>
