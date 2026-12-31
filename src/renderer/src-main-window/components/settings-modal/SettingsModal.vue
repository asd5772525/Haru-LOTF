<template>
  <NModal
    transform-origin="center"
    v-model:show="show"
    :class="styles['settings-modal']"
    :auto-focus="false"
  >
    <div class="sm">
      <!-- 左：标题、搜索、6 个页签 -->
      <aside class="sm__nav">
        <div class="sm__title">设置</div>
        <div class="sm__search">
          <NInput
            ref="searchEl"
            v-model:value="query"
            size="small"
            clearable
            placeholder="搜索设置"
            @keydown.enter.prevent="results[0] && goTo(results[0].id)"
            @keydown.esc.stop="query = ''"
          >
            <template #prefix><span class="opacity-60">⌕</span></template>
          </NInput>
        </div>

        <div v-if="query.trim()" class="sm__results">
          <button
            v-for="r in results"
            :key="r.id"
            type="button"
            class="sm__result"
            @click="goTo(r.id)"
          >
            <span class="sm__result-label">{{ r.label }}</span>
            <span class="sm__result-path"
              >{{ tabLabel(r.tab) }} · {{ r.section }}{{ r.advanced ? ' · 高级' : '' }}</span
            >
          </button>
          <div v-if="!results.length" class="sm__empty">没有找到「{{ query.trim() }}」相关的设置</div>
        </div>

        <nav v-else class="sm__tabs">
          <button
            v-for="tb in SETTINGS_TABS"
            :key="tb.key"
            type="button"
            class="sm__tab"
            :class="{ 'is-on': tab === tb.key }"
            @click="selectTab(tb.key)"
          >
            <NIcon class="sm__tab-icon"><component :is="ICONS[tb.key]" /></NIcon>
            <span class="sm__tab-label">{{ tb.label }}</span>
            <span class="sm__tab-count">{{ tabCountLabel(tb.key) }}</span>
          </button>
        </nav>

        <div class="sm__foot">
          带 <span class="sm__topbar">顶栏</span> 标记的项，顶栏上的开关就是它本身。<br />
          Ctrl + , 随时打开设置
        </div>
      </aside>

      <!-- 右：当前页签 -->
      <section class="sm__body">
        <header class="sm__head">
          <div class="min-w-0 flex-1">
            <h2 class="sm__h">{{ current.label }}</h2>
            <p class="sm__desc">{{ current.desc }}</p>
          </div>
          <button type="button" class="sm__close" aria-label="关闭" @click="show = false">✕</button>
        </header>
        <NScrollbar ref="scrollEl" class="sm__scroll">
          <div ref="contentEl" class="sm__content">
            <GeneralSettings v-if="tab === 'general'" />
            <AramSettings v-else-if="tab === 'aram'" />
            <TftSettings v-else-if="tab === 'tft'" />
            <AutomationSettings v-else-if="tab === 'automation'" />
            <WindowsSettings v-else-if="tab === 'windows'" />
            <AboutSettings v-else />
          </div>
        </NScrollbar>
      </section>
    </div>
  </NModal>
</template>

<script setup lang="ts">
import {
  Flash as FlashIcon
} from '@vicons/carbon'
import {
  Info24Regular as InfoIcon,
  Keyboard24Regular as KeyboardIcon,
  Settings24Regular as SettingsIcon,
  Shield24Regular as ShieldIcon,
  Board24Regular as HexagonIcon
} from '@vicons/fluent'
import { NIcon, NInput, NModal, NScrollbar } from 'naive-ui'
import { computed, nextTick, ref, useCssModule, useTemplateRef, watch } from 'vue'

import {
  SETTINGS_ENTRIES,
  SETTINGS_TABS,
  type SettingsTabKey,
  resolveSettingsTarget,
  searchSettings,
  tabCountLabel
} from './settings-index'
import { flashSetting, setAdvancedOpen } from './settings-nav'
import AboutSettings from './tabs/AboutSettings.vue'
import AramSettings from './tabs/AramSettings.vue'
import AutomationSettings from './tabs/AutomationSettings.vue'
import GeneralSettings from './tabs/GeneralSettings.vue'
import TftSettings from './tabs/TftSettings.vue'
import WindowsSettings from './tabs/WindowsSettings.vue'

const styles = useCssModule()

const show = defineModel<boolean>('show', { default: false })
/** 打开时要去的地方：新页签 id、旧页签 id（basic / ongoing-game …）或某条设置 id */
const tabName = defineModel<string>('tabName', { default: 'general' })

const ICONS: Record<SettingsTabKey, unknown> = {
  general: SettingsIcon,
  aram: ShieldIcon,
  tft: HexagonIcon,
  automation: FlashIcon,
  windows: KeyboardIcon,
  about: InfoIcon
}

const tab = ref<SettingsTabKey>('general')
const current = computed(() => SETTINGS_TABS.find((t) => t.key === tab.value)!)
const tabLabel = (k: SettingsTabKey) => SETTINGS_TABS.find((t) => t.key === k)?.label ?? ''

const query = ref('')
const results = computed(() => searchSettings(query.value).slice(0, 30))

const contentEl = useTemplateRef<HTMLElement>('contentEl')
const scrollEl = useTemplateRef('scrollEl')

const selectTab = (k: SettingsTabKey) => {
  tab.value = k
  tabName.value = k
  nextTick(() => scrollEl.value?.scrollTo({ top: 0 }))
}

/** 跳到某条设置：切页签、展开它所在的「高级」、滚过去闪一下 */
const goTo = async (id: string) => {
  const entry = SETTINGS_ENTRIES.find((e) => e.id === id)
  if (!entry) return
  if (entry.advanced) setAdvancedOpen(entry.advanced, true)
  tab.value = entry.tab
  query.value = ''
  await nextTick()
  // 页签组件可能还在渲染：多试几帧
  for (let i = 0; i < 6; i++) {
    if (flashSetting(contentEl.value, id)) return
    await new Promise((r) => requestAnimationFrame(r))
  }
}

watch(
  [show, tabName],
  ([visible, name]) => {
    if (!visible) return
    const target = resolveSettingsTarget(name)
    tab.value = target.tab
    if (target.anchor) void goTo(target.anchor)
  },
  { immediate: true }
)
</script>

<style scoped>
.sm {
  display: flex;
  height: 100%;
  min-height: 0;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(200, 170, 110, 0.22);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(255, 255, 255, 0.01)),
    rgba(14, 14, 17, 0.97);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
  color: #ece6d6;
}

.sm__nav {
  width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 18px 12px 14px;
  border-right: 1px solid rgba(200, 170, 110, 0.14);
  background: rgba(0, 0, 0, 0.18);
}
.sm__title {
  padding: 0 8px 12px;
  font-size: 16px;
  font-weight: 800;
}
.sm__search {
  padding: 0 2px 12px;
}
.sm__tabs {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sm__tab {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: rgba(236, 230, 214, 0.86);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}
.sm__tab:hover {
  background: rgba(255, 255, 255, 0.04);
}
.sm__tab.is-on {
  color: #ecd8a8;
  border-color: rgba(200, 170, 110, 0.55);
  background: linear-gradient(135deg, rgba(58, 47, 21, 0.9), rgba(42, 36, 16, 0.9));
  font-weight: 700;
}
.sm__tab-icon {
  font-size: 17px;
}
.sm__tab-label {
  flex: 1;
}
.sm__tab-count {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.45);
  font-weight: 400;
}
.sm__tab.is-on .sm__tab-count {
  color: rgba(243, 217, 139, 0.75);
}
.sm__results {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  min-height: 0;
  flex: 1;
}
.sm__result {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.sm__result:hover,
.sm__result:focus-visible {
  background: rgba(200, 170, 110, 0.1);
  outline: none;
}
.sm__result-label {
  font-size: 13px;
}
.sm__result-path {
  font-size: 12px;
  color: rgba(236, 230, 214, 0.5);
}
.sm__empty {
  padding: 10px;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.5);
}
.sm__foot {
  margin-top: auto;
  padding: 12px 8px 0;
  border-top: 1px solid rgba(200, 170, 110, 0.12);
  font-size: 12px;
  line-height: 1.7;
  color: rgba(236, 230, 214, 0.5);
}
.sm__topbar {
  color: #0ac8b9;
}

.sm__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.sm__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 24px 10px;
}
.sm__h {
  font-size: 20px;
  font-weight: 800;
}
.sm__desc {
  margin-top: 4px;
  font-size: 13px;
  color: rgba(236, 230, 214, 0.62);
}
.sm__close {
  border: 0;
  background: transparent;
  color: rgba(236, 230, 214, 0.7);
  font-size: 16px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 6px;
}
.sm__close:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}
.sm__scroll {
  flex: 1;
  min-height: 0;
}
.sm__content {
  padding: 6px 24px 28px;
}
</style>

<style>
/* 设置页里的分组小标题（金色字距，和设计稿一致） */
.settings-group-title {
  margin: 4px 0 -14px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--la-gold, #c8aa6e);
}
[data-sid].settings-flash {
  animation: settings-row-flash 1.6s ease;
  border-radius: 8px;
}
</style>

<style module>
.settings-modal {
  width: 90%;
  min-width: 760px;
  max-width: 1000px;
  height: min(86vh, 780px);
}
</style>
