<template>
  <span class="beautiful-akari" :class="{ 'akari-bold': bold }">{{ text ?? 'Haru-LOTF' }}</span>
</template>

<script setup lang="ts">
defineProps<{
  bold?: boolean
  text?: string
}>()
</script>

<style scoped>
.beautiful-akari {
  background-clip: text;
  color: transparent;
}

[data-theme='dark'] {
  .beautiful-akari {
    background-image: linear-gradient(90deg, #91dcff, #91dcff 10%, #ff59cb 55%, #ffc1eb 100%);
  }
}

.akari-bold {
  font-weight: bold;
}
</style>
