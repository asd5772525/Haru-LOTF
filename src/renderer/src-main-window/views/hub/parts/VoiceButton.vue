<template>
  <!-- 1.6.104：从 HubTopBar 拆出 —— 语音播报档位，点一下换下一档 -->
  <button class="voice" @click="cycle">语音 · {{ label }}</button>
</template>

<script setup lang="ts">
import { VOICE_LEVELS } from '@shared/haru/voice-cues'
import { computed } from 'vue'

import { voiceLevel } from '@main-window/composables/haru-prefs'

const label = computed(
  () => VOICE_LEVELS.find((l) => l.value === voiceLevel.value)?.label ?? '适中'
)
const cycle = () => {
  const i = VOICE_LEVELS.findIndex((l) => l.value === voiceLevel.value)
  voiceLevel.value = VOICE_LEVELS[(i + 1) % VOICE_LEVELS.length].value
}
</script>

<style scoped>
.voice {
  background: none;
  border: 0;
  color: inherit;
  font-size: 10px;
  cursor: pointer;
  padding: 0;
  /* 1.6.86 同款：放在可拖动区域里也要能点 */
  -webkit-app-region: no-drag;
}
</style>
