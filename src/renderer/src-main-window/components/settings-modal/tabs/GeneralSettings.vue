<template>
  <div class="flex flex-col gap-6">
    <SettingsSection title="窗口与语言">
      <SettingsRow
        data-sid="general.closeAction"
        label="主窗口关闭策略"
        :label-description="t('settings.app.basic.mainWindowCloseAction.description')"
        :label-width="400"
      >
        <NSelect
          class="w-40!"
          size="small"
          :value="mws.settings.closeAction"
          @update:value="(val) => wm.mainWindow.setCloseAction(val)"
          :options="closeActions"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="general.locale"
        label="语言 / Language"
        label-description="设置应用的主语言 / Set primary language"
        :label-width="400"
      >
        <NSelect
          class="w-40!"
          size="small"
          :value="as.settings.locale"
          @update:value="(val) => app.setLocale(val)"
          :options="locales"
        />
      </SettingsRow>
    </SettingsSection>

    <SettingsSection title="外观">
      <SettingsRow
        data-sid="general.background"
        label="背景"
        :label-description="t('settings.app.mainWindowUi.background.description')"
        :label-width="400"
      >
        <NRadioGroup
          size="small"
          :value="mainWindowBackgroundMode"
          @update:value="handleMainWindowBackgroundModeUpdate"
        >
          <NFlex :size="12">
            <NTooltip
              v-for="option in mainWindowBackgroundModeOptions"
              :key="option.value"
              placement="top"
              :disabled="!option.tooltip"
            >
              <template #trigger>
                <span class="inline-flex">
                  <NRadio :value="option.value" :disabled="option.disabled">{{
                    option.label
                  }}</NRadio>
                </span>
              </template>
              <div v-if="option.tooltip" class="max-w-64 text-xs">{{ option.tooltip }}</div>
            </NTooltip>
          </NFlex>
        </NRadioGroup>
      </SettingsRow>
    </SettingsSection>

    <SettingsSection title="客户端连接">
      <SettingsRow
        data-sid="general.autoConnect"
        label="自动连接客户端"
        :label-description="t('settings.app.lcConnection.autoConnect.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="lcs.settings.autoConnect"
          @update:value="(val: boolean) => lc.setAutoConnect(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="general.connectSound"
        label="语音提示 · 连接成功"
        label-description="连上英雄联盟客户端、打开云顶客户端时各播放一次：HUD 提示音 + 英文语音 “Connection established. All systems online.”（约 4 秒）。断线后很快重连不会重复响。所有语音提示排队播放，不会叠在一起；音量对下面几条都生效"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <NSwitch v-model:value="connectSoundEnabled" size="small" />
          <NSlider
            v-model:value="connectSoundVolume"
            :min="0"
            :max="1"
            :step="0.05"
            :format-tooltip="(v: number) => `${Math.round(v * 100)}%`"
            style="width: 120px"
          />
          <NButton size="tiny" secondary @click="playCue('connect', true)">试听</NButton>
        </div>
      </SettingsRow>
      <SettingsRow
        data-sid="general.acceptSound"
        label="语音提示 · 自动接受成功"
        label-description="英雄联盟自动接受对局、云顶自动接受成功时播放英文语音 “Match accepted. Good luck.”（约 3 秒）"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <NSwitch v-model:value="acceptSoundEnabled" size="small" />
          <NButton size="tiny" secondary @click="playCue('accept', true)">试听</NButton>
        </div>
      </SettingsRow>
      <SettingsRow
        data-sid="general.updateSound"
        label="语音提示 · 新版本可用"
        label-description="检查到 Haru 新版本时播放英文语音 “A new version is available.”（同一个版本只提示一次）"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <NSwitch v-model:value="updateSoundEnabled" size="small" />
          <NButton size="tiny" secondary @click="playCue('update', true)">试听</NButton>
        </div>
      </SettingsRow>
      <SettingsRow
        data-sid="general.praiseSound"
        label="语音提示 · 启动问候"
        label-description="打开 Haru 时随机播一句中文问候，一天最多一次（不和上次重复，偶尔会有「哈鲁哥真帅」彩蛋）；排在其它提示后面，不重叠"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <NSwitch v-model:value="praiseSoundEnabled" size="small" />
          <NButton size="tiny" secondary @click="playCue('praise', true)">试听</NButton>
        </div>
      </SettingsRow>
      <SettingsRow
        data-sid="general.wegamePath"
        label="WeGame 路径"
        label-description="点左上角 Haru 图标会启动 WeGame。默认自动查找并记住结果（更新后不用重新扫描）；找不到时在这里选 wegame.exe，装了新位置可点「重新扫描」"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <span class="wegame-path" :title="wegameShownPath">{{ wegameShownPath || '自动查找' }}</span>
          <NButton size="tiny" secondary @click="pickWeGame">选择…</NButton>
          <NButton v-if="wegameCustomPath" size="tiny" quaternary @click="wegameCustomPath = ''">恢复自动</NButton>
          <NButton size="tiny" secondary :loading="wegame.rescanning.value" @click="rescanInstall">
            重新扫描
          </NButton>
        </div>
      </SettingsRow>
    </SettingsSection>

    <SettingsSection title="对局中">
      <SettingsRow
        data-sid="general.respawnTimer"
        label="复活倒计时"
        topbar
        :label-description="t('settings.misc.respawnTimer.enabled.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="rts.settings.enabled"
          @update:value="(val) => rt.setEnabled(val)"
        />
      </SettingsRow>
    </SettingsSection>

    <SettingsSection title="隐私">
      <SettingsRow
        data-sid="general.streamerMode"
        label="直播模式（隐藏敏感信息）"
        :label-description="t('settings.misc.streamerMode.streamerMode.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="as.settings.streamerMode"
          @update:value="(val) => app.setStreamerMode(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="general.streamerStyledName"
        label="使用风格化的名字"
        :label-description="t('settings.misc.streamerMode.useAkariStyledName.description')"
        :label-width="400"
        :disabled="!as.settings.streamerMode"
      >
        <NSwitch
          size="small"
          :disabled="!as.settings.streamerMode"
          :value="as.settings.streamerModeUseAkariStyledName"
          @update:value="(val) => app.setStreamerModeUseAkariStyledName(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="general.contentProtection"
        label="内容保护"
        :label-description="t('settings.misc.streamerMode.contentProtection.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="wms.settings.contentProtection"
          @update:value="(val) => wm.setContentProtection(val)"
        />
      </SettingsRow>
    </SettingsSection>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { RespawnTimerRenderer } from '@renderer-shared/shards/respawn-timer'
import { useRespawnTimerStore } from '@renderer-shared/shards/respawn-timer/store'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import {
  useMainWindowStore,
  useWindowManagerStore
} from '@renderer-shared/shards/window-manager/store'
import { useTranslation } from 'i18next-vue'
import { NButton, NFlex, NRadio, NRadioGroup, NSelect, NSlider, NSwitch, NTooltip } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'

import {
  connectSoundEnabled,
  connectSoundVolume,
  acceptSoundEnabled,
  updateSoundEnabled,
  praiseSoundEnabled,
  wegameCustomPath
} from '@main-window/composables/haru-prefs'
import { playCue } from '@main-window/composables/useConnectChime'
import { useWeGame } from '@main-window/composables/useWeGame'

import { useHaruBackground } from '@main-window/composables/useHaruBackground'
import { useMainWindowUiStore } from '@main-window/shards/main-window-ui/store'

const { t } = useTranslation()

// 1.6.38 WeGame 路径
const wegame = useWeGame()
const wegameDetected = ref<string | null>(null)
const wegameShownPath = computed(() => wegameCustomPath.value || (wegameDetected.value ? `自动：${wegameDetected.value}` : ''))
const refreshWeGameDetected = async () => {
  try {
    wegameDetected.value = await wegame.detectPath()
  } catch {
    wegameDetected.value = null
  }
}
onMounted(refreshWeGameDetected)
const rescanInstall = async () => {
  await wegame.rescan()
  void refreshWeGameDetected()
}
const pickWeGame = async () => {
  await wegame.pickPath()
  void refreshWeGameDetected()
}

const as = useAppCommonStore()
const app = useInstance(AppCommonRenderer)
const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const rts = useRespawnTimerStore()
const rt = useInstance(RespawnTimerRenderer)
const wms = useWindowManagerStore()
const mws = useMainWindowStore()
const wm = useInstance(WindowManagerRenderer)
const muis = useMainWindowUiStore()

const closeActions = computed(() => [
  {
    label: t('settings.app.basic.mainWindowCloseAction.options.minimize-to-tray'),
    value: 'minimize-to-tray'
  },
  { label: t('settings.app.basic.mainWindowCloseAction.options.quit'), value: 'quit' },
  { label: t('settings.app.basic.mainWindowCloseAction.options.ask'), value: 'ask' }
])

const locales = [
  { label: '中文', value: 'zh-CN' },
  { label: 'English', value: 'en' }
]

type MainWindowBackgroundMode = 'profile-skin' | 'haru-art' | 'none' | 'mica'

const { pref: bgPref } = useHaruBackground()

const mainWindowBackgroundMode = computed<MainWindowBackgroundMode>(() => {
  if (wms.settings.backgroundMaterial === 'mica') return 'mica'
  if (muis.frontendSettings.useProfileSkinAsBackground) return 'profile-skin'
  if (bgPref.value.art) return 'haru-art'
  return 'none'
})

const mainWindowBackgroundModeOptions = computed(() => [
  {
    label: t('settings.app.mainWindowUi.background.options.profileSkin'),
    value: 'profile-skin',
    tooltip: t('settings.app.mainWindowUi.background.tooltips.profileSkin'),
    disabled: false
  },
  {
    label: 'Haru 原画',
    value: 'haru-art',
    tooltip: '随软件自带的原创背景图，只以约 8% 的可见度垫底，不影响看内容；默认关闭',
    disabled: false
  },
  {
    label: t('settings.app.mainWindowUi.background.options.none'),
    value: 'none',
    tooltip: '',
    disabled: false
  },
  {
    label: t('settings.app.mainWindowUi.background.options.mica'),
    value: 'mica',
    tooltip: t('settings.app.mainWindowUi.background.tooltips.mica'),
    disabled: !wms.supportsMica
  }
])

const handleMainWindowBackgroundModeUpdate = (value: string | number | boolean) => {
  const mode = value as MainWindowBackgroundMode
  if (mode === 'profile-skin') {
    muis.frontendSettings.useProfileSkinAsBackground = true
    bgPref.value.art = true
    void wm.setBackgroundMaterial('none')
    return
  }
  bgPref.value.art = mode === 'haru-art'
  muis.frontendSettings.useProfileSkinAsBackground = false
  void wm.setBackgroundMaterial(mode === 'mica' ? 'mica' : 'none')
}
</script>

<style scoped>
.wegame-path {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.74);
}
</style>
