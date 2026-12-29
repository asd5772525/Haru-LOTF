<template>
  <section>
    <!-- 城邦专属模块：算法在 shared/haru/hub-regions/modules/<kind>.ts，这里只负责显示 -->
    <div class="mod__title">{{ mod.title }}</div>
    <div class="mod__value">{{ mod.value }}</div>
    <div v-if="mod.items" class="mod__items">
      <span v-for="it in mod.items" :key="it.label">
        <i>{{ it.label }}</i
        ><b>{{ it.value }}</b>
        <em v-if="it.p !== undefined"><u :style="{ width: `${Math.round(it.p * 100)}%` }" /></em>
      </span>
    </div>
    <div v-else-if="mod.segments" class="mod__seg">
      <i v-for="n in mod.segments.total" :key="n" :class="{ 'is-on': n <= mod.segments.filled }" />
    </div>
    <div v-else class="mod__bar">
      <u :style="{ width: `${Math.round(mod.progress * 100)}%` }" />
    </div>
    <div class="mod__sub">{{ mod.sub }}</div>
  </section>
</template>

<script setup lang="ts">
import type { ModuleView } from '@shared/haru/hub-regions'

defineProps<{ mod: ModuleView }>()
</script>

<style scoped>
.module.is-h .mod__value {
  grid-row: span 2;
  align-self: center;
}
.mod__title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--rg-accent2);
}
.mod__value {
  font-size: 22px;
  font-weight: 800;
  color: var(--rg-accent);
  text-shadow: 0 0 12px color-mix(in srgb, var(--rg-accent) 50%, transparent);
}
.mod__sub {
  font-size: 11px;
  opacity: 0.75;
}
.mod__bar,
.mod__items em {
  display: block;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.mod__bar u,
.mod__items u {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--rg-accent2), var(--rg-accent));
}
.mod__seg {
  display: flex;
  gap: 4px;
}
.mod__seg i {
  flex: 1;
  height: 7px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
}
.mod__seg i.is-on {
  background: var(--rg-accent);
  box-shadow: 0 0 8px var(--rg-accent);
}
.mod__items {
  display: flex;
  gap: 10px;
}
.mod__items span {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
}
.mod__items i {
  font-style: normal;
  opacity: 0.65;
}
</style>
