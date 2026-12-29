<template>
  <section>
    <header class="hd">HARU {{ word }}</header>
    <ul class="log__list">
      <li v-for="(e, i) in entries.slice(-8)" :key="e.t + ':' + i" :class="`is-${e.tone}`">
        <time>{{ formatLogTime(e.t) }}</time>
        <span class="log__tag">{{ TAG_LABEL[e.tag] ?? e.tag }}</span>
        <span class="log__txt">{{ e.text }}</span>
      </li>
      <li v-if="!entries.length" class="empty">暂无动态</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { HARU_LOG_TAG_LABEL as TAG_LABEL, formatLogTime } from '@shared/haru/haru-log'

defineProps<{
  /** 播报标题（每个城邦叫法不同） */
  word: string
  entries: { t: number; tone: string; tag: string; text: string }[]
}>()
</script>

<style scoped src="./hub-common.css"></style>
<style scoped>
/* ===== 播报 ===== */
.log__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  overflow: hidden;
}
.log__list li {
  display: flex;
  gap: 6px;
  white-space: nowrap;
}
.log__list time {
  opacity: 0.55;
  font-variant-numeric: tabular-nums;
}
.log__tag {
  color: var(--rg-accent2);
}
.log__list .is-ok .log__tag {
  color: #6be39a;
}
.log__list .is-warn .log__tag,
.log__list .is-bad .log__tag {
  color: #ff9b7b;
}
.log__txt {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
