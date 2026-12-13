<template>
  <!-- 页面提示条：首次使用时显示，关掉后不再出现（使用指南里可恢复） -->
  <Transition name="la-fade">
    <div v-if="!dismissedTips.has(id)" class="haru-tip">
      <span class="haru-tip__icon">i</span>
      <div class="haru-tip__text"><slot /></div>
      <button v-if="guideSection" class="haru-tip__link" @click="openGuide(guideSection)">详细</button>
      <button class="haru-tip__close" title="知道了，不再显示" @click="dismissTip(id)">知道了</button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { dismissTip, dismissedTips, openGuide } from './help-state'

defineProps<{ id: string; guideSection?: string }>()
</script>

<style scoped>
.haru-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid rgba(214, 178, 94, 0.35);
  background: rgba(214, 178, 94, 0.08);
  font-size: 12px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.85);
}
.haru-tip__icon {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  font-style: italic;
  line-height: 16px;
  text-align: center;
  color: #1a1408;
  background: #e9cf7f;
}
.haru-tip__text {
  flex: 1;
  min-width: 0;
}
.haru-tip__link,
.haru-tip__close {
  flex-shrink: 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}
.haru-tip__link {
  color: #e9cf7f;
}
.haru-tip__close {
  color: rgba(255, 255, 255, 0.55);
}
.haru-tip__close:hover {
  color: #fff;
}
</style>
