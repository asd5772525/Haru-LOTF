<template>
  <div class="h-full w-full">
    <NScrollbar class="relative h-full max-w-full">
      <div class="mx-auto max-w-[800px] p-6">
        <SettingsSection title="大乱斗符文与技能">
          <SettingsRow
            label="英雄确定后自动换符文和召唤师技能"
            label-description="极地大乱斗 / 海克斯大乱斗：英雄确定（含替补席换人、重随）后，按大乱斗推荐自动设置召唤师技能，并写入自己的「[Haru]」符文页（不覆盖你的其它页）。自动设置后你手动改过的，这一局不再动。下方「英雄配置」里给该英雄配过的优先。"
            :label-width="260"
          >
            <NSwitch v-model:value="aramAutoLoadoutEnabled" size="small" />
          </SettingsRow>
        </SettingsSection>
        <SettingsSection :title="t('automation.champConfig.title')">
          <SettingsRow
            :label="t('automation.champConfig.enabled.label')"
            :label-description="t('automation.champConfig.enabled.description')"
            :label-width="260"
          >
            <NSwitch
              @update:value="(v) => ac.setEnabled(v)"
              :value="acs.settings.enabled"
              size="small"
            ></NSwitch>
          </SettingsRow>
          <SettingsRow
            :label="t('automation.champConfig.configure.label')"
            :label-width="260"
            align="start"
          >
            <ChampionConfig />
          </SettingsRow>
        </SettingsSection>
      </div>
    </NScrollbar>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AutoChampConfigRenderer } from '@renderer-shared/shards/auto-champ-config'
import { useAutoChampConfigStore } from '@renderer-shared/shards/auto-champ-config/store'
import { useTranslation } from 'i18next-vue'
import { NScrollbar, NSwitch } from 'naive-ui'

import { aramAutoLoadoutEnabled } from '@main-window/views/aram/auto-loadout'

import ChampionConfig from './components/auto-champ-config/ChampionConfig.vue'

const { t } = useTranslation()

const acs = useAutoChampConfigStore()
const ac = useInstance(AutoChampConfigRenderer)
</script>
