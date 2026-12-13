<template>
  <!-- 本次更新内容 -->
  <NModal
    :show="whatsNew.show"
    preset="card"
    :title="whatsNew.mode === 'since' ? `已更新到 ${version}` : '更新内容'"
    style="width: 640px; max-width: 92vw"
    @update:show="(v: boolean) => (whatsNew.show = v)"
  >
    <NScrollbar style="max-height: 62vh">
      <div v-for="s in shownSections" :key="s.version" class="wn-sec">
        <div class="wn-title">{{ s.title }}</div>
        <div class="markdown-body wn-body" v-html="render(s.body)" />
      </div>
      <div v-if="!shownSections.length" class="dim">暂无更新记录</div>
    </NScrollbar>
    <template #footer>
      <div class="wn-foot">
        <button v-if="whatsNew.mode === 'since'" class="link" @click="whatsNew.mode = 'all'">查看全部更新</button>
        <div class="flex-1" />
        <NButton size="small" type="primary" @click="whatsNew.show = false">知道了</NButton>
      </div>
    </template>
  </NModal>
</template>

<script setup lang="ts">
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { markdownIt } from '@renderer-shared/utils/markdown'
import { parseChangelog, sectionsSince } from '@shared/haru/changelog'
import { NButton, NModal, NScrollbar } from 'naive-ui'
import { computed, watch } from 'vue'

// 仓库根目录的 CHANGELOG.md 打进安装包，离线也能看
import changelogMd from '../../../../../CHANGELOG.md?raw'
import { consentDone } from '../first-run-gate'
import { openWhatsNew, whatsNew } from './help-state'

const app = useAppCommonStore()
const version = computed(() => app.version)

const LAST_SEEN_KEY = 'haru-last-seen-version-v1'
const lastSeenAtOpen = localStorage.getItem(LAST_SEEN_KEY)

const shownSections = computed(() =>
  whatsNew.value.mode === 'all'
    ? parseChangelog(changelogMd)
    : sectionsSince(changelogMd, lastSeenAtOpen, version.value)
)

const render = (md: string) => markdownIt.render(md)

// 更新后第一次打开（首次门完成后）弹出本次更新内容；全新安装不弹，只记下版本
watch(
  () => [version.value, consentDone.value] as const,
  ([v, done]) => {
    if (!done || !v || v === '0.0.0') return
    const last = localStorage.getItem(LAST_SEEN_KEY)
    if (last !== v) {
      localStorage.setItem(LAST_SEEN_KEY, v)
      if (last) openWhatsNew('since')
    }
  },
  { immediate: true }
)

</script>

<style scoped>
.wn-sec + .wn-sec {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.wn-title {
  margin-bottom: 6px;
  font-size: 15px;
  font-weight: 700;
  color: #e9cf7f;
}
.wn-body {
  font-size: 13px;
  background: transparent !important;
}
.wn-foot {
  display: flex;
  align-items: center;
  gap: 14px;
}
.link {
  border: 0;
  background: transparent;
  color: #e9cf7f;
  font-size: 12px;
  cursor: pointer;
}
.dim {
  color: rgba(255, 255, 255, 0.5);
}
</style>
