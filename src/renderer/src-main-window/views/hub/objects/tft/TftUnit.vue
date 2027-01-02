<template>
  <!-- 1.6.109：云顶棋子：费用色描边 + 星级 + 最多三件装备（小图压在底边） -->
  <span
    class="tu"
    :class="`c${Math.min(5, Math.max(1, unit.cost || 1))}`"
    :style="box"
    :title="title"
  >
    <img
      v-if="unit.icon && !bad"
      class="pic"
      :src="unit.icon"
      alt=""
      draggable="false"
      decoding="async"
      loading="lazy"
      @error="bad = true"
    />
    <i v-else class="pic ph">{{ unit.name.slice(0, 1) }}</i>
    <em v-if="unit.star >= 2" class="st" :class="`s${Math.min(3, unit.star)}`">{{
      '★'.repeat(Math.min(3, unit.star))
    }}</em>
    <span v-if="items && unit.items.length" class="it">
      <img
        v-for="(s, i) in unit.items"
        :key="i"
        :src="s"
        alt=""
        draggable="false"
        decoding="async"
        loading="lazy"
        @error="hide"
      />
    </span>
  </span>
</template>

<script setup lang="ts">
import type { HubTftUnit } from '@shared/haru/hub-tft'
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ unit: HubTftUnit; size?: number; items?: boolean }>(), {
  size: 30,
  items: true
})
// 图裂了就显示名字首字 / 藏掉装备小图
const bad = ref(false)
watch(
  () => props.unit.icon,
  () => (bad.value = false)
)
const hide = (e: Event) => ((e.target as HTMLElement).style.display = 'none')
const box = computed(() => ({ width: `${props.size}px`, height: `${props.size}px` }))
const title = computed(
  () => `${props.unit.name}${props.unit.star >= 2 ? ` ${props.unit.star}星` : ''}`
)
</script>

<style scoped>
.tu {
  position: relative;
  display: block;
  flex: none;
  --cc: #9aa4af;
}
.c2 {
  --cc: #22c26a;
}
.c3 {
  --cc: #2a9ff0;
}
.c4 {
  --cc: #c950e0;
}
.c5 {
  --cc: #ffb93b;
}
.pic {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  border: 1.5px solid var(--cc);
  box-sizing: border-box;
  object-fit: cover;
  background: rgba(0, 0, 0, 0.5);
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.6);
}
.ph {
  display: flex;
  align-items: center;
  justify-content: center;
  font-style: normal;
  font-size: 12px;
  color: #eee;
}
.st {
  position: absolute;
  left: 0;
  right: 0;
  top: -5px;
  text-align: center;
  font-style: normal;
  font-size: 9px;
  line-height: 10px;
  letter-spacing: -1px;
  text-shadow:
    0 0 2px #000,
    0 1px 2px #000;
}
.s2 {
  color: #dfe6ee;
}
.s3 {
  color: #ffd257;
}
.it {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -5px;
  display: flex;
  justify-content: center;
  gap: 1px;
}
.it img {
  width: 30%;
  max-width: 12px;
  aspect-ratio: 1;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.75);
}
</style>
