<template>
  <div
    class="box-border size-full overflow-hidden rounded-lg bg-neutral-100 px-2 py-4 dark:bg-neutral-800"
  >
    <SettingsSection no-bg>
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-black/80 dark:text-white/90">
            {{ t('opgg.view.settings.title') }}
          </span>
          <NIcon
            class="cursor-pointer rounded text-lg text-black/50 transition-colors hover:bg-black/8 hover:text-black/80 dark:text-white/50 hover:dark:bg-white/8 dark:hover:text-white/80"
            @click="$emit('close')"
          >
            <Close />
          </NIcon>
        </div>
      </template>
      <SettingsRow
        label="选人时自动跳转"
        label-description="进入选人阶段后自动切到这里，并跟着你选的英雄显示海克斯排名和出装"
      >
        <NSwitch v-model:value="os.frontendSettings.autoJumpInChampSelect" size="small" />
      </SettingsRow>
      <SettingsRow
        label="选人时不弹出主窗口，只闪烁任务栏"
        label-description="主窗口在后台或最小化时，只让任务栏图标闪烁提醒，不遮挡客户端；关闭后会像以前一样把主窗口显示出来"
      >
        <NSwitch
          v-model:value="os.frontendSettings.flashInsteadOfShowInChampSelect"
          size="small"
          :disabled="!os.frontendSettings.autoJumpInChampSelect"
        />
      </SettingsRow>
      <SettingsRow
        :label="t('opgg.view.settings.flashPosition.label')"
        :label-description="t('opgg.view.settings.flashPosition.description')"
        align="start"
      >
        <NRadioGroup size="small" :value="flashPosition" @update:value="setFlashPosition">
          <div class="flex flex-col gap-1">
            <NRadio value="d" :title="t('opgg.view.settings.flashPosition.options.d')">D</NRadio>
            <NRadio value="f" :title="t('opgg.view.settings.flashPosition.options.f')">F</NRadio>
            <NRadio value="auto" :title="t('opgg.view.settings.flashPosition.options.auto')">
              {{ t('opgg.view.settings.flashPosition.auto') }}
            </NRadio>
          </div>
        </NRadioGroup>
      </SettingsRow>
      <SettingsRow
        :label="t('opgg.view.settings.autoApplyRunes.label')"
        :label-description="t('opgg.view.settings.autoApplyRunes.description')"
      >
        <NSwitch v-model:value="os.frontendSettings.autoApplyRunes" size="small" />
      </SettingsRow>
      <SettingsRow
        :label="t('opgg.view.settings.autoApplySpells.label')"
        :label-description="t('opgg.view.settings.autoApplySpells.description')"
      >
        <NSwitch v-model:value="os.frontendSettings.autoApplySpells" size="small" />
      </SettingsRow>
      <SettingsRow
        :label="t('opgg.view.settings.autoApplyItems.label')"
        :label-description="t('opgg.view.settings.autoApplyItems.description')"
      >
        <NSwitch v-model:value="os.frontendSettings.autoApplyItems" size="small" />
      </SettingsRow>
    </SettingsSection>
  </div>
</template>

<script setup lang="ts">
import { useOpggStore } from '@main-window/shards/opgg/store'
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { Close } from '@vicons/ionicons5'
import { useTranslation } from 'i18next-vue'
import { NIcon, NRadio, NRadioGroup, NSwitch } from 'naive-ui'

import { useOpgg } from '../context'

const { t } = useTranslation()

const os = useOpggStore()

const { flashPosition, setFlashPosition } = useOpgg()

const emits = defineEmits<{
  close: []
}>()
</script>
