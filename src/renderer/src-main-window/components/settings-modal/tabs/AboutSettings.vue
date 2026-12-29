<template>
  <div class="flex flex-col gap-6">
    <section data-sid="about.version" class="about-head">
      <img class="about-head__logo" src="@renderer-shared/assets/icon/haru-lotf.webp" alt="logo" />
      <div class="min-w-0 flex-1">
        <div class="about-head__name">{{ t('appName', { ns: 'common' }) }}</div>
        <div class="about-head__meta">
          版本 {{ as.version }} · MIT 许可
          <span v-if="sus.releaseInfo?.isNew" class="about-head__new"
            >有新版本 {{ sus.releaseInfo.version }}</span
          >
        </div>
        <div class="about-head__desc">
          {{ t('settings.about.descriptionBefore', { version: as.version }) }}
        </div>
      </div>
    </section>

    <h4 class="settings-group-title">更新</h4>
    <SettingsSection
      :footer="
        sus.isUpdateSupportedOnCurrentPlatform
          ? undefined
          : t('settings.app.selfUpdate.temporarilyUnsupported')
      "
    >
      <SettingsRow
        data-sid="about.autoCheck"
        label="自动检查更新"
        :label-description="t('settings.app.selfUpdate.autoCheckUpdates.description')"
        :label-width="400"
        :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
      >
        <NSwitch
          size="small"
          :value="sus.settings.autoCheckUpdates"
          :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
          @update:value="(val: boolean) => su.setAutoCheckUpdates(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="about.autoDownload"
        label="自动下载更新"
        :label-description="t('settings.app.selfUpdate.autoDownloadUpdates.description')"
        :label-width="400"
        :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
      >
        <NSwitch
          size="small"
          :value="sus.settings.autoDownloadUpdates"
          :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
          @update:value="(val: boolean) => su.setAutoDownloadUpdates(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="about.whatsNew"
        label="更新内容"
        label-description="历次更新了什么（Haru 菜单里的「更新内容」打开的是同一处）"
        :label-width="400"
      >
        <NButton size="small" secondary @click="openWhatsNew('all')">查看更新内容</NButton>
      </SettingsRow>
      <SettingsRow
        data-sid="about.checkUpdates"
        label="检查更新"
        :label-width="400"
        :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
      >
        <NFlex align="center" class="max-w-full justify-end">
          <NButton
            size="small"
            :loading="sus.isCheckingUpdates"
            :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
            secondary
            type="primary"
            @click="() => checkUpdates()"
            >检查更新</NButton
          >
          <NButton
            size="small"
            v-if="sus.releaseInfo"
            :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
            secondary
            @click="() => sn.showNewReleaseModal()"
          >
            {{
              sus.releaseInfo.isNew
                ? t('settings.app.selfUpdate.newRelease')
                : t('settings.app.selfUpdate.currentRelease')
            }}
          </NButton>
          <NButton
            size="small"
            v-if="sus.releaseInfo?.isNew && sus.releaseInfo.isUpdateSupported"
            :disabled="!sus.isUpdateSupportedOnCurrentPlatform || sus.updateProgressInfo !== null"
            secondary
            @click="() => su.startUpdate()"
          >
            {{ t('settings.app.selfUpdate.downloadRelease') }}
          </NButton>
          <NButton
            size="small"
            v-if="sus.updateProgressInfo"
            :disabled="!sus.isUpdateSupportedOnCurrentPlatform"
            secondary
            type="warning"
            @click="() => su.cancelUpdate()"
          >
            {{ t('settings.app.selfUpdate.cancelUpdate') }}
          </NButton>
        </NFlex>
      </SettingsRow>
      <SettingsRow
        data-sid="about.downloadPage"
        label="下载页地址"
        label-description="在线更新失败时「前往下载页」打开的地址。留空用默认（或发布说明里写的）。"
        :label-width="400"
      >
        <NFlex align="center" :wrap="false" class="max-w-full justify-end">
          <NInput
            v-model:value="downloadPageDraft"
            size="small"
            class="w-64!"
            clearable
            :placeholder="downloadPageUrl"
            @keyup.enter="saveDownloadPage"
          />
          <NButton size="small" secondary @click="saveDownloadPage">保存</NButton>
          <ExternalLink class="text-xs" :href="downloadPageUrl">打开</ExternalLink>
        </NFlex>
      </SettingsRow>
      <SettingsRow
        v-if="sus.updateProgressInfo"
        :label="t('settings.app.selfUpdate.updateProgress.label')"
        :label-description="t('settings.app.selfUpdate.updateProgress.description')"
        :label-width="400"
        align="start"
      >
        <NSteps
          class="w-full"
          vertical
          size="small"
          :current="processStatus.current"
          :status="processStatus.status"
        >
          <NStep>
            <template #title>
              <span class="text-xs">{{ t('settings.app.selfUpdate.updateProgress.downloading') }}</span>
            </template>
            <div class="text-xs">
              {{
                t('settings.app.selfUpdate.updateProgress.finished', {
                  progress: (sus.updateProgressInfo.downloadingProgress * 100).toFixed()
                })
              }}
            </div>
            <div class="text-xs" v-if="sus.updateProgressInfo.phase === 'downloading'">
              {{
                t('settings.app.selfUpdate.updateProgress.remain', {
                  time: formatSeconds(sus.updateProgressInfo.downloadTimeLeft, 1)
                })
              }}
            </div>
            <div class="text-xs" v-if="sus.updateProgressInfo.phase === 'download-failed'">
              {{ t('settings.app.selfUpdate.updateProgress.downloadFailed') }}
              <ExternalLink :href="downloadPageUrl">前往下载页手动更新</ExternalLink>
            </div>
          </NStep>
          <NStep>
            <template #title>
              <span class="text-xs">{{
                t('settings.app.selfUpdate.updateProgress.waitingForRestart')
              }}</span>
            </template>
            <div class="text-xs">
              {{ t('settings.app.selfUpdate.updateProgress.waitingForRestartDescription') }}
            </div>
          </NStep>
        </NSteps>
      </SettingsRow>
      <SettingsRow
        v-if="processStatus.current === 1 && processStatus.status !== 'error'"
        :label="t('settings.app.selfUpdate.updateDir.label')"
        :label-description="t('settings.app.selfUpdate.updateDir.description')"
        :label-width="400"
      >
        <NButton size="small" secondary @click="() => su.openNewUpdatesDir()">{{
          t('settings.app.selfUpdate.updateDir.open')
        }}</NButton>
      </SettingsRow>
    </SettingsSection>

    <h4 class="settings-group-title">数据</h4>
    <SettingsSection>
      <SettingsRow
        data-sid="about.tagged"
        label="管理标记的玩家"
        label-description="你给玩家写的标记（选人 / 对局里会提示）"
        :label-width="400"
      >
        <NButton size="small" secondary @click="showTagged = true">管理标记的玩家</NButton>
      </SettingsRow>
    </SettingsSection>
    <SavedSettings />
    <NModal
      v-model:show="showTagged"
      preset="card"
      size="small"
      title="标记的玩家"
      style="width: min(860px, 92vw); height: min(76vh, 680px)"
      :content-style="{ minHeight: 0, display: 'flex', flexDirection: 'column' }"
    >
      <TaggedPlayers class="min-h-0 flex-1" />
    </NModal>

    <SettingsAdvanced
      id="about-adv"
      title="高级"
      summary="首选数据源、WMI、日志级别、HTTP 代理、硬件加速、开发者"
    >
      <SettingsSection title="连接与数据源">
        <SettingsRow
          data-sid="about.lolSource"
          label="首选数据源"
          :label-description="t('settings.app.basic.preferredLolSource.description')"
          :label-width="400"
        >
          <NSelect
            class="w-40!"
            size="small"
            :value="as.settings.preferredLolSource"
            @update:value="(val) => app.setPreferredLolSource(val)"
            :options="lolSourceOptions"
          />
        </SettingsRow>
        <SettingsRow
          v-if="as.isWindows"
          data-sid="about.wmi"
          label="使用 WMI 查询命令行"
          :label-description="t('settings.app.lcConnection.useWmi.description')"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="lcus.settings.useWmi"
            @update:value="(val: boolean) => lcu.setUseWmi(val)"
          />
        </SettingsRow>
        <SettingsRow
          v-if="as.isWindows"
          data-sid="about.rebuildWmi"
          label="重建 WMI"
          :label-description="t('settings.app.lcConnection.rebuildWmi.description')"
          :label-width="400"
        >
          <NButton size="small" @click="() => lcu.rebuildWmi()" type="warning">
            {{ t('settings.app.lcConnection.rebuildWmi.rebuildButton') }}
          </NButton>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="网络与性能">
        <SettingsRow
          data-sid="about.logLevel"
          label="日志级别"
          :label-description="t('settings.app.misc.logLevel.description')"
          :label-width="400"
        >
          <NSelect
            class="w-40!"
            size="small"
            :value="ls.logLevel"
            @update:value="(val) => lg.setLogLevel(val)"
            :options="logLevels"
          />
        </SettingsRow>
        <SettingsRow
          data-sid="about.proxy"
          label="HTTP 代理"
          :label-description="t('settings.app.misc.httpProxy.strategy.description')"
          :label-width="400"
        >
          <NSelect
            :options="httpProxyStrategies"
            class="w-40!"
            size="small"
            :value="as.settings.httpProxy.strategy"
            @update:value="(val) => updateHttpProxySettings({ strategy: val })"
          />
        </SettingsRow>
        <template v-if="as.settings.httpProxy.strategy === 'force'">
          <SettingsRow
            :label="t('settings.app.misc.httpProxy.host.label')"
            :label-description="t('settings.app.misc.httpProxy.host.description')"
            :label-width="400"
          >
            <NInput
              :value="as.settings.httpProxy.host"
              class="w-40!"
              size="small"
              placeholder="Host"
              :status="as.settings.httpProxy.host.trim() ? 'success' : 'warning'"
              @update:value="(val) => updateHttpProxySettings({ host: val })"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('settings.app.misc.httpProxy.port.label')"
            :label-description="t('settings.app.misc.httpProxy.port.description')"
            :label-width="400"
          >
            <NInputNumber
              :show-button="false"
              :min="1"
              :max="65535"
              :value="as.settings.httpProxy.port"
              class="w-40!"
              size="small"
              @update:value="(val) => updateHttpProxySettings({ port: val || 1 })"
            />
          </SettingsRow>
        </template>
        <SettingsRow
          data-sid="about.hwAccel"
          label="禁用硬件加速"
          :label-description="t('settings.app.misc.disableHardwareAcceleration.description')"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="as.baseConfig?.disableHardwareAcceleration ?? false"
            @update:value="(val: boolean) => handleDisableHardwareAcceleration(val)"
          />
        </SettingsRow>
      </SettingsSection>
      <div data-sid="about.dev">
        <h4 class="settings-group-title mb-3">开发者</h4>
        <DebugSettings />
      </div>
    </SettingsAdvanced>

    <SettingsSection title="卸载">
      <SettingsRow
        data-sid="about.uninstall"
        label="卸载应用"
        :label-description="t('settings.app.misc.uninstallApp.description')"
        :label-width="400"
      >
        <NButton size="small" type="error" @click="() => handleUninstallApp()">
          {{ t('settings.app.misc.uninstallApp.button') }}
        </NButton>
      </SettingsRow>
    </SettingsSection>
    <div class="text-xs text-black/55 dark:text-white/55">{{ t('settings.about.copyright') }}</div>
  </div>
</template>

<script setup lang="ts">
import { useDownloadPage } from '@main-window/composables/useDownloadPage'
import ExternalLink from '@renderer-shared/components/ExternalLink.vue'
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { HttpProxySetting, useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { LeagueClientUxRenderer } from '@renderer-shared/shards/league-client-ux'
import { useLeagueClientUxStore } from '@renderer-shared/shards/league-client-ux/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { useLoggerStore } from '@renderer-shared/shards/logger/store'
import { SelfUpdateRenderer } from '@renderer-shared/shards/self-update'
import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { formatSeconds } from '@shared/utils/format'
import { useTranslation } from 'i18next-vue'
import {
  NButton,
  NFlex,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NStep,
  NSteps,
  NSwitch,
  useDialog
} from 'naive-ui'
import { computed, ref } from 'vue'
import { useMessage } from 'naive-ui'

import { openWhatsNew } from '@main-window/components/help/help-state'
import { useUpdateActions } from '@main-window/composables/useUpdateActions'
import { SimpleNotificationsRenderer } from '@main-window/shards/simple-notifications'

import DebugSettings from '../DebugSettings.vue'
import SettingsAdvanced from '../SettingsAdvanced.vue'
import SavedSettings from '../storage-settings/SavedSettings.vue'
import TaggedPlayers from '../storage-settings/TaggedPlayers.vue'

const { url: downloadPageUrl, custom: customDownloadPage, setCustom: setCustomDownloadPage } =
  useDownloadPage()
const message = useMessage()
const downloadPageDraft = ref(customDownloadPage.value)
const saveDownloadPage = () => {
  if (!setCustomDownloadPage(downloadPageDraft.value)) {
    message.warning('地址需以 http:// 或 https:// 开头')
    return
  }
  downloadPageDraft.value = customDownloadPage.value
  message.success(customDownloadPage.value ? '下载页地址已保存' : '已恢复默认下载页')
}
const { t } = useTranslation()

const as = useAppCommonStore()
const app = useInstance(AppCommonRenderer)
const sus = useSelfUpdateStore()
const su = useInstance(SelfUpdateRenderer)
const sn = useInstance(SimpleNotificationsRenderer)
const lcus = useLeagueClientUxStore()
const lcu = useInstance(LeagueClientUxRenderer)
const ls = useLoggerStore()
const lg = useInstance(LoggerRenderer)
const { checkUpdates } = useUpdateActions()

const showTagged = ref(false)

const lolSourceOptions = [
  { label: 'SGP', value: 'sgp' },
  { label: 'LCU', value: 'lcu' }
]

const logLevels = [
  { label: 'Info', value: 'info' },
  { label: 'Warn', value: 'warn' },
  { label: 'Error', value: 'error' },
  { label: 'Debug', value: 'debug' }
]

const httpProxyStrategies = computed(() => [
  { label: t('settings.app.misc.httpProxy.strategy.options.disable'), value: 'disable' },
  { label: t('settings.app.misc.httpProxy.strategy.options.force'), value: 'force' }
])

const updateHttpProxySettings = (obj: Partial<HttpProxySetting>) => {
  app.setHttpProxy({ ...as.settings.httpProxy, ...obj })
}

const dialog = useDialog()
const handleDisableHardwareAcceleration = (val: boolean) => {
  dialog.warning({
    title: val
      ? t('settings.app.misc.disableHardwareAccelerationDialog.disableText')
      : t('settings.app.misc.disableHardwareAccelerationDialog.enableText'),
    content: val
      ? t('settings.app.misc.disableHardwareAccelerationDialog.disableConfirmation')
      : t('settings.app.misc.disableHardwareAccelerationDialog.enableConfirmation'),
    positiveText: t('settings.app.misc.disableHardwareAccelerationDialog.positiveText'),
    negativeText: t('settings.app.misc.disableHardwareAccelerationDialog.negativeText'),
    onPositiveClick: async () => {
      await app.setDisableHardwareAcceleration(val)
    }
  })
}

const handleUninstallApp = () => {
  dialog.warning({
    title: t('settings.app.misc.uninstallApp.title'),
    content: t('settings.app.misc.uninstallApp.content'),
    positiveText: t('settings.app.misc.uninstallApp.positiveText'),
    negativeText: t('settings.app.misc.uninstallApp.negativeText'),
    positiveButtonProps: { type: 'error' },
    onPositiveClick: async () => {
      if (!import.meta.env.DEV) {
        await su.uninstallApp()
      }
    }
  })
}

const processStatus = computed(() => {
  switch (sus.updateProgressInfo?.phase) {
    case 'downloading':
      return { current: 1, status: 'process' as const }
    case 'download-failed':
      return { current: 1, status: 'error' as const }
    case 'waiting-for-restart':
      return { current: 2, status: 'process' as const }
    default:
      return { current: 0, status: 'wait' as const }
  }
})
</script>

<style scoped>
.about-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 4px 12px;
}
.about-head__logo {
  width: 64px;
  height: 64px;
  border-radius: 16px;
}
.about-head__name {
  font-size: 16px;
  font-weight: 800;
}
.about-head__meta {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(236, 230, 214, 0.7);
}
.about-head__new {
  margin-left: 8px;
  padding: 0 8px;
  border-radius: 8px;
  color: #ecd8a8;
  border: 1px solid rgba(200, 170, 110, 0.5);
  background: rgba(200, 170, 110, 0.08);
}
.about-head__desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: rgba(236, 230, 214, 0.6);
}
</style>
