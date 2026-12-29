<template>
  <!-- 1.6.84：动态播报：标题 + 画师的 link 分隔条 + 三行，每行前面一个 bullet -->
  <div class="log" :style="{ left: `${x}px`, top: `${y}px`, width: `${w}px` }">
    <div class="lab serif sh t1">{{ title }}</div>
    <img v-if="obj.link" class="link" :src="obj.link" alt="" draggable="false" decoding="async" />
    <div v-for="(l, i) in shown" :key="i" class="ln">
      <img
        v-if="obj.bullet"
        class="bu"
        :src="obj.bullet"
        alt=""
        draggable="false"
        decoding="async"
      />
      <span class="sh t1">{{ l }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  x: number
  y: number
  w: number
  title: string
  lines: string[]
  obj: Record<string, string>
}>()
const shown = computed(() => (props.lines.length ? props.lines.slice(0, 3) : ['暂无动态']))
</script>

<style scoped src="./obj.css"></style>
<style scoped>
.log {
  position: absolute;
  z-index: 6;
}
.lab {
  position: static;
}
.link {
  display: block;
  width: 100%;
  height: 26px;
  margin: 0 0 4px;
  object-fit: fill;
}
.ln {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  font-size: 12.5px;
  color: #f4ead9;
}
.ln span {
  flex: 1;
  min-width: 0;
}
.bu {
  width: 16px;
  height: 16px;
  flex: none;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.6));
}
</style>
