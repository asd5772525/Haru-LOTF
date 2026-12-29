<template>
  <div
    class="app-frame"
    :class="{
      mica: preferMica,
      'use-plain-bg': !backgroundImageUrl
    }"
  >
    <SettingsModal v-model:show="isShowingSettingModal" v-model:tab-name="settingModelTab" />
    <MainWindowCloseConfirmModal />
    <FirstRunGate />
    <VersionPraiseGate />
    <HelpModals />
    <HaruToasts />

    <SetupInAppScope />

    <div class="app-frame__right">
      <TopBar />

      <div class="app-frame__right-content" ref="contentEl">
        <!-- 1.6.39：两个客户端都没连上时，两个世界先显示未连接默认页（页面照常加载在下面，连上立刻切回） -->
        <div v-show="!showDisconnectedHome" class="app-frame__routes" :inert="showDisconnectedHome || undefined">
          <RouterView v-slot="{ Component }">
            <Transition name="la-page">
              <KeepAlive>
                <component :is="Component" />
              </KeepAlive>
            </Transition>
          </RouterView>
        </div>
        <Transition name="dh-fade">
          <DisconnectedHome v-if="showDisconnectedHome" class="app-frame__home" />
        </Transition>
      </div>
    </div>

    <!--transition background profile skin -->
    <Transition name="bg-fade">
      <div
        v-if="backgroundImageUrl && !preferMica"
        :key="backgroundImageUrl"
        class="background-wallpaper"
        :class="{
          'no-image': !backgroundImageUrl,
          'is-art': isArtBg
        }"
        :style="{
          backgroundImage: `url('${backgroundImageUrl}')`
        }"
      ></div>
    </Transition>

    <!-- watermark -->
    <div v-if="as.isRabiVersion" class="version-watermark">
      {{ t('appName', { ns: 'common' }) }} {{ as.version }}
    </div>
  </div>
</template>

<script setup lang="ts">
import FirstRunGate from './components/FirstRunGate.vue'
import VersionPraiseGate from './components/VersionPraiseGate.vue'
import DisconnectedHome from '@main-window/views/home/DisconnectedHome.vue'
import { useDisconnectedHomeGate } from '@main-window/views/home/use-disconnected-home'
import HaruToasts from '@renderer-shared/components/haru-hints/HaruToasts.vue'
import { useHaruBackground } from '@main-window/composables/useHaruBackground'
import { useHubRegionSync } from '@main-window/composables/hub-region'
import { useEnterConfirm } from '@main-window/composables/useEnterConfirm'
import { useOpggAutoJump } from '@main-window/composables/useOpggAutoJump'
import { useTftDataAutoSync } from '@main-window/composables/useTftDataAutoSync'
import { useOverlayCycleSync } from '@main-window/views/tft/use-overlay-cycle'
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { SetupInAppScope } from '@renderer-shared/shards/setup-in-app-scope/setup-in-app-scope-component'
import { greeting } from '@renderer-shared/utils/greeting'
import { useElementSize, useEventListener } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { computed, onBeforeUnmount, ref, useTemplateRef, watchEffect } from 'vue'

import HelpModals from '@main-window/components/help/HelpModals.vue'
import TopBar from '@main-window/components/topbar/TopBar.vue'

import MainWindowCloseConfirmModal from './components/MainWindowCloseConfirmModal.vue'
import SettingsModal from './components/settings-modal/SettingsModal.vue'
import { useMicaAvailability } from './composables/useMicaAvailability'
import { provideMainWindowAppContext } from './context'
import { router } from './routes'
import { MainWindowUiRenderer } from './shards/main-window-ui'
import { useMainWindowUiStore } from './shards/main-window-ui/store'

const mui = useInstance(MainWindowUiRenderer)

const app = useInstance(AppCommonRenderer)

// 1.6.46：大厅助手的快捷按钮 → 主窗口跳转
useInstance(WindowManagerRenderer).mainWindow.onNavigate((to) => {
  if (to && typeof to === 'object' && typeof to.name === 'string') {
    router.push(to).catch(() => {})
  }
})
const as = useAppCommonStore()
useOpggAutoJump()
// 弹窗里按 Enter 确认
useEnterConfirm()
// 云顶腾讯数据后台自动同步（无需重启即可拿到版本更新）
useTftDataAutoSync()
// 小窗快捷键切换阵容：同步「收藏 + 我的阵容」列表给主进程
useOverlayCycleSync()
// 1.6.39 未连接默认页
const showDisconnectedHome = useDisconnectedHomeGate()
// 1.6.82：城邦跟着拿到的英雄走（在哪个页面都记下来）
useHubRegionSync()

// 列表密度：写到根元素，CSS 变量据此切换
const muiStore = useMainWindowUiStore()
watchEffect(() => {
  document.documentElement.dataset.density = muiStore.frontendSettings.listDensity
})

const { t } = useTranslation()

greeting(as.version)

const contentEl = useTemplateRef('contentEl')
const { width, height } = useElementSize(contentEl)

provideMainWindowAppContext({
  contentWidth: width,
  contentHeight: height,
  openSettingsModal: (tabName?: string) => {
    isShowingSettingModal.value = true
    if (tabName) {
      settingModelTab.value = tabName
    }
  }
})

const isShowingSettingModal = ref(false)
const settingModelTab = ref('general')

const preferMica = useMicaAvailability()
const profileBackgroundUrl = mui.usePreferredBackgroundImageUrl()
const { url: artUrl } = useHaruBackground()
// 个人资料皮肤优先；没有时（未连接客户端或没选）用 Haru 原画
const backgroundImageUrl = computed(() => profileBackgroundUrl.value ?? artUrl.value)
const isArtBg = computed(() => !profileBackgroundUrl.value && !!artUrl.value)

const toggleMicaClass = (enabled: boolean) => {
  document.documentElement.classList.toggle('mica-enabled', enabled)
  document.body.classList.toggle('mica-enabled', enabled)
}

watchEffect(() => {
  toggleMicaClass(preferMica.value)
})

onBeforeUnmount(() => {
  toggleMicaClass(false)
})

app.onApplicationMenuAboutClick(() => {
  isShowingSettingModal.value = true
  settingModelTab.value = 'about'
})

app.onApplicationMenuSettingsClick(() => {
  isShowingSettingModal.value = true
  settingModelTab.value = 'general'
})

// Ctrl + ,（macOS 上 ⌘ + ,）随时打开设置
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === ',') {
    e.preventDefault()
    isShowingSettingModal.value = true
  }
})
</script>

<style scoped>
.app-frame {
  position: relative;
  height: 100%;
  display: flex;
  min-width: var(--la-app-min-width);
  min-height: var(--la-app-min-height);

  &:not(.mica) {
    background: radial-gradient(1200px 520px at 70% -12%, #15203a 0, #0a0e17 58%), #050a14;
  }

  .app-frame__right {
    display: flex;
    flex-direction: column;
    z-index: 5;
    width: 0;
    flex: 1;
    overflow: hidden;

    .app-frame__right-content {
      position: relative;
      height: 0;
      flex: 1;
      overflow: hidden;
    }

    .app-frame__routes {
      height: 100%;
    }

    .app-frame__home {
      position: absolute;
      inset: 0;
      z-index: 1;
    }
  }

  .version-watermark {
    position: absolute;
    bottom: 8px;
    right: 16px;
    z-index: 10;
    font-size: 12px;
    opacity: 0.4;
    pointer-events: none;
  }
}

/* 背景图（个人资料皮肤 / Haru 原画）：只以 ≤8% 的可见度垫在暖金光晕下面 */
.background-wallpaper {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  z-index: 0;
  opacity: 0.08;
  pointer-events: none;
  filter: saturate(0.8);
  -webkit-mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.5) 60%, transparent 100%);
  mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.5) 60%, transparent 100%);
}

.background-wallpaper.is-art {
  background-position: right center;
}

.app-background {
  position: relative;
  height: 100%;
  display: flex;
  min-width: var(--la-app-min-width);
  min-height: var(--la-app-min-height);

  &.use-plain-bg:not(.mica) {
    background-color: var(--la-background-color-primary);
  }
}

.bg-fade-enter-active,
.bg-fade-leave-active {
  transition: opacity 0.3s;
}

.bg-fade-enter-from,
.bg-fade-leave-to {
  opacity: 0;
}

.bg-fade-enter-to,
.bg-fade-leave-from {
  opacity: 0.08;
}
</style>

<style>
/* 1.6.39 未连接默认页淡入淡出 */
.dh-fade-enter-active,
.dh-fade-leave-active {
  transition: opacity 0.25s ease;
}
.dh-fade-enter-from,
.dh-fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .dh-fade-enter-active,
  .dh-fade-leave-active {
    transition: none;
  }
}
</style>
