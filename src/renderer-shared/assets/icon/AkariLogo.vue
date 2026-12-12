<template>
  <!-- Haru-LOTF 图标；保留组件名以免改动引用处 -->
  <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <image :href="logo" x="0" y="0" width="512" height="512" />
  </svg>
</template>

<script setup lang="ts">
import logo from './haru-lotf.png'
</script>
