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

    <SetupInAppScope />

    <div class="app-frame__left">
      <Sidebar />
    </div>

    <div class="app-frame__right">
      <MainWindowTitlebar />

      <div class="app-frame__right-content" ref="contentEl">
        <RouterView v-slot="{ Component }">
          <Transition name="la-page">
            <KeepAlive>
              <component :is="Component" />
            </KeepAlive>
          </Transition>
        </RouterView>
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

    <!-- 海克斯六边形底纹：极淡，只在空白处可见 -->
    <div v-if="bgPref.pattern && !preferMica" class="hex-pattern" aria-hidden="true"></div>

    <!-- watermark -->
    <div v-if="as.isRabiVersion" class="version-watermark">
      {{ t('appName', { ns: 'common' }) }} {{ as.version }}
    </div>
  </div>
</template>

<script setup lang="ts">
import FirstRunGate from './components/FirstRunGate.vue'
import { useHaruBackground } from '@main-window/composables/useHaruBackground'
import { useOpggAutoJump } from '@main-window/composables/useOpggAutoJump'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { SetupInAppScope } from '@renderer-shared/shards/setup-in-app-scope/setup-in-app-scope-component'
import { greeting } from '@renderer-shared/utils/greeting'
import { useElementSize } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { computed, onBeforeUnmount, ref, useTemplateRef, watchEffect } from 'vue'

import Sidebar from '@main-window/components/sidebar/Sidebar.vue'

import MainWindowCloseConfirmModal from './components/MainWindowCloseConfirmModal.vue'
import SettingsModal from './components/settings-modal/SettingsModal.vue'
import MainWindowTitlebar from './components/titlebar/MainWindowTitlebar.vue'
import { useMicaAvailability } from './composables/useMicaAvailability'
import { provideMainWindowAppContext } from './context'
import { MainWindowUiRenderer } from './shards/main-window-ui'
import { useMainWindowUiStore } from './shards/main-window-ui/store'

const mui = useInstance(MainWindowUiRenderer)

const app = useInstance(AppCommonRenderer)
const as = useAppCommonStore()
useOpggAutoJump()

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
const settingModelTab = ref('basic')

const preferMica = useMicaAvailability()
const profileBackgroundUrl = mui.usePreferredBackgroundImageUrl()
const { pref: bgPref, url: artUrl } = useHaruBackground()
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
  settingModelTab.value = 'basic'
})
</script>

<style scoped>
.app-frame {
  position: relative;
  height: 100%;
  display: flex;
  min-width: var(--la-app-min-width);
  min-height: var(--la-app-min-height);

  &.use-plain-bg:not(.mica) {
    background:
      radial-gradient(900px 500px at 85% -10%, rgba(212, 175, 55, 0.07), transparent 60%),
      radial-gradient(700px 400px at -10% 110%, rgba(212, 175, 55, 0.04), transparent 60%),
      var(--la-background-color-primary);
  }

  .app-frame__left {
    background-color: rgba(0, 0, 0, 0.45);
    border-right: 1px solid rgba(212, 175, 55, 0.12);
    z-index: 10;

    [data-theme='dark'] & {
      background-color: rgba(0, 0, 0, 0.45);
    }
  }

  .app-frame__right {
    display: flex;
    flex-direction: column;
    z-index: 5;
    width: 0;
    flex: 1;
    overflow: hidden;

    .app-frame__right-content {
      height: 0;
      flex: 1;
      overflow: hidden;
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

.background-wallpaper {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  z-index: 0;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;

    background: linear-gradient(
      180deg,
      rgba(243, 243, 244, 0.9) 0%,
      rgba(243, 243, 244, 0.95) 75%,
      rgba(243, 243, 244, 0.95) 100%
    );
  }

  &.no-image::before {
    background: none;
  }

  [data-theme='dark'] &::before {
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.88) 0%,
      rgba(0, 0, 0, 0.92) 75%,
      rgba(0, 0, 0, 0.92) 100%
    );
  }
}

.background-wallpaper.is-art {
  /* 原画放在右上，向左下渐隐到纯黑，内容区保持深色 */
  background-size: cover;
  background-position: right center;
  background-repeat: no-repeat;
  filter: saturate(0.95);
  -webkit-mask-image: radial-gradient(
    140% 130% at 80% 20%,
    #000 0%,
    rgba(0, 0, 0, 0.55) 45%,
    transparent 80%
  );
  mask-image: radial-gradient(
    140% 130% at 80% 20%,
    #000 0%,
    rgba(0, 0, 0, 0.55) 45%,
    transparent 80%
  );

  [data-theme='dark'] &::before {
    background:
      linear-gradient(
        90deg,
        rgba(8, 8, 10, 0.85) 0%,
        rgba(8, 8, 10, 0.45) 55%,
        rgba(8, 8, 10, 0.12) 100%
      ),
      linear-gradient(180deg, rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0.75) 100%);
  }
}

.hex-pattern {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.07;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='97' viewBox='0 0 56 97'%3E%3Cpath d='M28 0l28 16.2v32.3L28 64.7 0 48.5V16.2zM28 64.7v32.3' fill='none' stroke='%23d4af37' stroke-width='1'/%3E%3C/svg%3E");
  background-size: 56px 97px;
  -webkit-mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%);
  mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%);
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
  opacity: 1;
}
</style>
