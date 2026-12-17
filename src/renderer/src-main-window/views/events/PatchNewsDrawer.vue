<template>
  <!-- 版本改动：在当前世界里从右侧滑出，不跳到「资讯活动」；完整版仍在 资讯活动 › 版本资讯 -->
  <NDrawer
    :show="show"
    placement="right"
    :width="drawerWidth"
    :auto-focus="false"
    @update:show="(v: boolean) => $emit('update:show', v)"
  >
    <NDrawerContent :native-scrollbar="false" closable body-content-style="padding: 0 0 16px">
      <template #header>
        <span class="pnd__title">版本改动</span>
        <span class="pnd__game">{{ game === 'tft' ? '云顶之弈' : '海克斯大乱斗' }}</span>
      </template>
      <PatchNewsPanel v-if="mounted" :fixed-game="game" class="px-4 pt-2" />
      <template #footer>
        <button type="button" class="haru-subnav__action" @click="openFull">在「资讯活动 › 版本资讯」里看完整版 ›</button>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<script setup lang="ts">
import { useWindowSize } from '@vueuse/core'
import { NDrawer, NDrawerContent } from 'naive-ui'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import PatchNewsPanel from './PatchNewsPanel.vue'

const props = defineProps<{ show: boolean; game: 'aram' | 'tft' }>()
const emit = defineEmits<{ 'update:show': [v: boolean] }>()

// 第一次打开时才挂载（公告解析要读数据），之后保留
const mounted = ref(false)
watch(
  () => props.show,
  (v) => v && (mounted.value = true),
  { immediate: true }
)

const { width } = useWindowSize()
const drawerWidth = computed(() => Math.min(640, Math.max(360, Math.round(width.value * 0.46))))

const router = useRouter()
const openFull = () => {
  emit('update:show', false)
  void router.push({ name: 'events', query: { tab: 'news', game: props.game } })
}
</script>

<style scoped>
.pnd__title {
  font-size: var(--la-fs-title);
  font-weight: 600;
  color: var(--la-text-1);
}
.pnd__game {
  margin-left: 8px;
  font-size: var(--la-fs-xs);
  color: var(--la-text-2);
}
</style>
