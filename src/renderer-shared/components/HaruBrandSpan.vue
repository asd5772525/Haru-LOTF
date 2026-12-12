<template>
  <span class="haru-brand" :class="{ 'haru-brand-bold': bold }">{{ text ?? 'Haru-LOTF' }}</span>
</template>

<script setup lang="ts">
defineProps<{
  bold?: boolean
  text?: string
}>()
</script>

<style scoped>
.haru-brand {
  background-clip: text;
  color: transparent;
}

[data-theme='dark'] {
  .haru-brand {
    background-image: linear-gradient(90deg, #f3d58a, #d4af37 45%, #5fd6c8 100%);
  }
}

.haru-brand-bold {
  font-weight: bold;
}
</style>
