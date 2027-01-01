<template>
  <div>
    <div class="flex flex-col gap-6">
      <SettingsSection :title="t('settings.debug.files.title')">
        <SettingsRow
          :label="t('settings.debug.files.logs.label')"
          :label-description="t('settings.debug.files.logs.description')"
          :label-width="400"
        >
          <NButton size="small" secondary type="primary" @click="() => handleShowLogsDir()"
            >{{ t('settings.debug.files.logs.button') }}
          </NButton>
        </SettingsRow>
        <SettingsRow :label="t('settings.debug.files.appData.label')" :label-width="400">
          <template #labelDescription>
            <TranslationComponent :translation="t('settings.debug.files.appData.description.full')">
              <template #details>
                <NPopover :delay="50">
                  <template #trigger>
                    <span class="cursor-pointer font-bold text-black/80 dark:text-white">
                      {{ t('settings.debug.files.appData.popoverTrigger') }}
                    </span>
                  </template>
                  <table>
                    <colgroup>
                      <col class="w-25" />
                    </colgroup>
                    <tbody class="text-xs">
                      <tr>
                        <td>Haru-LOTF.db</td>
                        <td>{{ t('settings.debug.files.appData.description.part2') }}</td>
                      </tr>
                      <tr>
                        <td>NewUpdates/</td>
                        <td>{{ t('settings.debug.files.appData.description.part3') }}</td>
                      </tr>
                      <tr>
                        <td>HaruConfig/</td>
                        <td>{{ t('settings.debug.files.appData.description.part4') }}</td>
                      </tr>
                      <tr>
                        <td>base-config.json</td>
                        <td>{{ t('settings.debug.files.appData.description.part5') }}</td>
                      </tr>
                    </tbody>
                  </table>
                </NPopover>
              </template>
            </TranslationComponent>
          </template>
          <NButton size="small" secondary type="primary" @click="() => handleShowUserDataDir()">{{
            t('settings.debug.files.appData.button')
          }}</NButton>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        :title="
          lc.isConnected
            ? t('settings.debug.lcuConnection.titleConnected')
            : t('settings.debug.lcuConnection.titleDisconnected')
        "
      >
        <div class="max-w-full overflow-x-auto p-3">
          <NTable size="small" bordered>
            <colgroup>
              <col class="w-30" />
              <col />
            </colgroup>
            <tbody>
              <tr>
                <td>{{ t('settings.debug.lcuConnection.port') }}</td>
                <td><CopyableText :text="lc.auth?.port ?? '-'" /></td>
              </tr>
              <tr>
                <td>{{ t('settings.debug.lcuConnection.pid') }}</td>
                <td><CopyableText :text="lc.auth?.pid ?? '-'" /></td>
              </tr>
              <tr>
                <td>{{ t('settings.debug.lcuConnection.auth') }}</td>
                <td><CopyableText :text="lc.auth?.authToken ?? '-'" /></td>
              </tr>
              <tr>
                <td>{{ t('settings.debug.lcuConnection.rsoPlatform') }}</td>
                <td>
                  <CopyableText :text="lc.auth?.rsoPlatformId ?? '-'">{{
                    (lc.auth?.rsoPlatformId
                      ? TENCENT_RSO_PLATFORM_NAME[lc.auth.rsoPlatformId] || lc.auth.rsoPlatformId
                      : lc.auth?.rsoPlatformId) || '-'
                  }}</CopyableText>
                </td>
              </tr>
              <tr>
                <td>{{ t('settings.debug.lcuConnection.region') }}</td>
                <td>
                  <CopyableText :text="lc.auth?.region ?? '-'">{{
                    lc.auth?.region
                      ? REGION_NAME[lc.auth.region] || lc.auth.region
                      : lc.auth?.region || '-'
                  }}</CopyableText>
                </td>
              </tr>
            </tbody>
          </NTable>
        </div>
      </SettingsSection>
      <SettingsSection :title="t('settings.debug.gameflow.title')">
        <div class="p-3 text-[13px]">
          <span v-if="lc.isConnected"
            >{{ gameflowText[lc.gameflow.phase || 'None'] }} ({{ lc.gameflow.phase }})</span
          >
          <span v-else>{{ t('settings.debug.gameflow.unavailable') }}</span>
        </div>
      </SettingsSection>
      <SettingsSection v-if="as.isElevated">
        <template #header>
          <HaruBrandSpan
            class="text-sm leading-5 font-bold text-black/80 dark:text-white/90"
            text="Haru-LOTF"
          />
        </template>
        <div class="p-3 text-[13px]">{{ t('settings.debug.inAdministrator.description') }}</div>
      </SettingsSection>
      <SettingsSection title="Runtime Info">
        <div class="max-w-full overflow-x-auto p-3">
          <NDescriptions
            v-if="runtimeInfo"
            bordered
            size="small"
            :columns="6"
            label-placement="top"
            class="select-text"
          >
            <NDescriptionsItem label="Version">{{ runtimeInfo.version }}</NDescriptionsItem>
            <NDescriptionsItem label="PID">{{ runtimeInfo.pid }}</NDescriptionsItem>
            <NDescriptionsItem label="Platform">{{ runtimeInfo.platform }}</NDescriptionsItem>
            <NDescriptionsItem label="Arch">{{ runtimeInfo.arch }}</NDescriptionsItem>
            <NDescriptionsItem label="Uptime"
              >{{ runtimeInfo.uptime.toFixed(2) }} s</NDescriptionsItem
            >
            <NDescriptionsItem label="CPUs">
              {{ runtimeInfo.os.cpus.length }}
            </NDescriptionsItem>
            <NDescriptionsItem label="OS Type">
              {{ runtimeInfo.os.type }}
            </NDescriptionsItem>
            <NDescriptionsItem label="OS Release">
              {{ runtimeInfo.os.release }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Memory">
              {{ runtimeInfo.os.totalmem }} ({{ (runtimeInfo.os.totalmem / 1073741824).toFixed(2) }}
              GB)
            </NDescriptionsItem>
            <NDescriptionsItem label="NODE_ENV" :span="3">
              {{ runtimeInfo.env.NODE_ENV }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Argv" :span="6">
              <span class="font-mono">{{
              runtimeInfo.argv.map((a: string) => (a.includes(' ') ? `"${a}"` : a)).join(' ')
              }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="Electron">
              {{ runtimeInfo.versions.electron }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Node">
              {{ runtimeInfo.versions.node }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Chrome">
              {{ runtimeInfo.versions.chrome }}
            </NDescriptionsItem>
            <NDescriptionsItem label="V8">
              {{ runtimeInfo.versions.v8 }}
            </NDescriptionsItem>
          </NDescriptions>
        </div>
      </SettingsSection>
    </div>
  </div>
</template>

<script setup lang="tsx">
import CopyableText from '@renderer-shared/components/CopyableText.vue'
import HaruBrandSpan from '@renderer-shared/components/HaruBrandSpan.vue'
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AppCommonRenderer } from '@renderer-shared/shards/app-common'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { REGION_NAME, TENCENT_RSO_PLATFORM_NAME } from '@shared/utils/platform-names'
import { useIntervalFn } from '@vueuse/core'
import { TranslationComponent, useTranslation } from 'i18next-vue'
import {
  NButton,
  NDescriptions,
  NDescriptionsItem,
  NPopover,
  NTable
} from 'naive-ui'
import { computed, shallowRef } from 'vue'

const { t } = useTranslation()

const lc = useLeagueClientStore()
const as = useAppCommonStore()

const log = useInstance(LoggerRenderer)
const app = useInstance(AppCommonRenderer)

const gameflowText = computed(() => {
  return {
    Matchmaking: t('settings.debug.gameflow.Matchmaking'),
    ChampSelect: t('settings.debug.gameflow.ChampSelect'),
    ReadyCheck: t('settings.debug.gameflow.ReadyCheck'),
    InProgress: t('settings.debug.gameflow.InProgress'),
    EndOfGame: t('settings.debug.gameflow.EndOfGame'),
    Lobby: t('settings.debug.gameflow.Lobby'),
    GameStart: t('settings.debug.gameflow.GameStart'),
    None: t('settings.debug.gameflow.None'),
    Reconnect: t('settings.debug.gameflow.Reconnect'),
    WaitingForStats: t('settings.debug.gameflow.WaitingForStats'),
    PreEndOfGame: t('settings.debug.gameflow.PreEndOfGame'),
    WatchInProgress: t('settings.debug.gameflow.WatchInProgress')
  }
})

const handleShowLogsDir = async () => {
  await log.openLogsDir()
}

const handleShowUserDataDir = async () => {
  await app.openUserDataDir()
}

const runtimeInfo = shallowRef<any>(null)

useIntervalFn(
  async () => {
    runtimeInfo.value = await app.getRuntimeInfo()
  },
  2000,
  { immediateCallback: true }
)
</script>

<style module>
.table :global(.n-data-table-empty) {
  --n-empty-padding: 12px;
}
</style>
