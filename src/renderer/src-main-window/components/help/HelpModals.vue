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
        <button class="link" @click="openGuide()">使用指南</button>
        <div class="flex-1" />
        <NButton size="small" type="primary" @click="whatsNew.show = false">知道了</NButton>
      </div>
    </template>
  </NModal>

  <!-- 使用指南 -->
  <NModal
    :show="guide.show"
    preset="card"
    title="使用指南"
    style="width: 760px; max-width: 94vw"
    @update:show="(v: boolean) => (guide.show = v)"
  >
    <div class="gd">
      <nav class="gd-nav">
        <button
          v-for="s in GUIDE"
          :key="s.key"
          class="gd-nav__item"
          :class="{ 'is-on': currentSection === s.key }"
          @click="guide.section = s.key"
        >
          {{ s.name }}
        </button>
      </nav>
      <NScrollbar class="gd-body" style="max-height: 62vh">
        <div v-for="it in sectionItems" :key="it.title" class="gd-item">
          <div class="gd-item__title">{{ it.title }}</div>
          <div class="gd-item__where">位置：{{ it.where }}</div>
          <ul>
            <li v-for="(h, i) in it.how" :key="i">{{ h }}</li>
          </ul>
          <div v-if="it.note" class="gd-item__note">注意：{{ it.note }}</div>
        </div>
      </NScrollbar>
    </div>
    <template #footer>
      <div class="wn-foot">
        <button class="link" @click="resetAllTips">重新显示页面提示</button>
        <button class="link" @click="openWhatsNew('all')">查看更新内容</button>
        <div class="flex-1" />
        <NButton size="small" @click="guide.show = false">关闭</NButton>
      </div>
    </template>
  </NModal>
</template>

<script setup lang="ts">
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { markdownIt } from '@renderer-shared/utils/markdown'
import { parseChangelog, sectionsSince } from '@shared/haru/changelog'
import { NButton, NModal, NScrollbar, useMessage } from 'naive-ui'
import { computed, watch } from 'vue'

// 仓库根目录的 CHANGELOG.md 打进安装包，离线也能看
import changelogMd from '../../../../../CHANGELOG.md?raw'
import { consentDone } from '../first-run-gate'
import { GUIDE } from './guide-content'
import { guide, openGuide, openWhatsNew, resetTips, whatsNew } from './help-state'

const app = useAppCommonStore()
const message = useMessage()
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

const currentSection = computed(() => guide.value.section ?? GUIDE[0].key)
const sectionItems = computed(() => GUIDE.find((s) => s.key === currentSection.value)?.items ?? [])

const resetAllTips = () => {
  resetTips()
  message.success('页面提示已恢复')
}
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
.gd {
  display: flex;
  gap: 14px;
}
.gd-nav {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 2px;
  width: 110px;
}
.gd-nav__item {
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  text-align: left;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.7);
  background: transparent;
  cursor: pointer;
}
.gd-nav__item.is-on {
  color: #e9cf7f;
  background: rgba(214, 178, 94, 0.14);
}
.gd-body {
  flex: 1;
  min-width: 0;
}
.gd-item {
  padding: 8px 4px 10px;
}
.gd-item + .gd-item {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.gd-item__title {
  font-size: 14px;
  font-weight: 700;
}
.gd-item__where {
  margin: 2px 0 4px;
  font-size: 12px;
  color: #7fe0b8;
}
.gd-item ul {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.85);
}
.gd-item__note {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(255, 200, 120, 0.85);
}
</style>
