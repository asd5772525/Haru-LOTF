<template>
  <section>
    <!-- 战记 -->
    <img :src="seal" class="strip__seal" alt="" />
    <b class="strip__head">{{ story.head }}</b>
    <span class="strip__title">{{ story.title }}</span>
    <span class="strip__text">— {{ story.text }}</span>
    <small class="strip__ver">v{{ version }}</small>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  seal: string
  story: { head: string; title: string; text: string }
  version: string
}>()
</script>

<style scoped>
.strip__seal {
  height: 120%;
  max-height: 60px;
  object-fit: contain;
  flex: none;
}
.strip__head {
  color: var(--rg-accent2);
  letter-spacing: 0.1em;
}
.strip__title {
  font-weight: 700;
  font-size: 15px;
  letter-spacing: 0.15em;
}
.strip__text {
  opacity: 0.8;
  overflow: hidden;
  text-overflow: ellipsis;
}
.strip__ver {
  margin-left: auto;
  font-size: 10px;
  opacity: 0.5;
}
</style>
