<template>
  <div class="masked-component">
    <slot />
    <Transition name="bi-fade">
      <div v-if="show" class="mask">
        <slot name="mask" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
const show = defineModel('showMask', {
  default: false
})
</script>

<style scoped>
.masked-component {
  position: relative;
  overflow: hidden;
  height: 100%;
}

.mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  /* 1.6.81：不用毛玻璃，直接不透明遮住 */
  background: rgba(10, 14, 23, 0.92);
  z-index: 2000;
}
</style>
