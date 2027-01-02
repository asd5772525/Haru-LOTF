<template>
  <!-- 1.6.109：云顶羁绊：六边形底，铜 / 银 / 金 / 彩，图标压成深色 -->
  <span
    class="tt"
    :class="`y${Math.min(4, Math.max(1, trait.style))}`"
    :style="box"
    :title="`${trait.units} ${trait.name}`"
  >
    <img
      v-if="trait.icon && !bad"
      :src="trait.icon"
      alt=""
      draggable="false"
      decoding="async"
      loading="lazy"
      @error="bad = true"
    />
  </span>
</template>

<script setup lang="ts">
import type { HubTftTrait } from '@shared/haru/hub-tft'
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ trait: HubTftTrait; size?: number }>(), { size: 20 })
const bad = ref(false)
watch(
  () => props.trait.icon,
  () => (bad.value = false)
)
const box = computed(() => ({
  width: `${props.size}px`,
  height: `${Math.round(props.size * 1.1)}px`
}))
</script>

<style scoped>
.tt {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: #14110c;
}
.tt::before {
  content: '';
  position: absolute;
  inset: 1.5px;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: var(--tg);
}
.y1 {
  --tg: linear-gradient(160deg, #c98a62, #7a4a30);
}
.y2 {
  --tg: linear-gradient(160deg, #e4ebf2, #8c98a4);
}
.y3 {
  --tg: linear-gradient(160deg, #ffe08a, #c0901e);
}
.y4 {
  --tg: linear-gradient(135deg, #ffb3e6, #9ee7ff 45%, #fff0a0 75%, #d7a6ff);
}
.tt img {
  position: relative;
  width: 64%;
  height: 64%;
  object-fit: contain;
  filter: brightness(0) opacity(0.82);
}
</style>
