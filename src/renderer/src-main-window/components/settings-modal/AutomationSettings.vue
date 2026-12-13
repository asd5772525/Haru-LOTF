<template>
  <!-- 自动化（接受 / 选人 / 英雄配置 / 其它）：原「我的 → 自动化」页面，搬进设置 -->
  <NTabs v-model:value="tab" type="segment" size="small" animated class="automation-settings">
    <NTabPane name="auto-gameflow" :tab="t('automation.home.autoGameflow')">
      <AutoGameflow />
    </NTabPane>
    <NTabPane name="auto-select" :tab="t('automation.home.autoSelect')">
      <AutoSelect />
    </NTabPane>
    <NTabPane name="auto-champ-config" :tab="t('automation.home.autoChampConfig')">
      <AutoChampConfig />
    </NTabPane>
    <NTabPane name="misc" :tab="t('automation.home.autoMisc')">
      <AutoMisc />
    </NTabPane>
  </NTabs>
</template>

<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import { NTabPane, NTabs } from 'naive-ui'
import { ref } from 'vue'

import AutoChampConfig from '@main-window/views/automation/AutoChampConfig.vue'
import AutoGameflow from '@main-window/views/automation/AutoGameflow.vue'
import AutoMisc from '@main-window/views/automation/AutoMisc.vue'
import AutoSelect from '@main-window/views/automation/AutoSelect.vue'

const { t } = useTranslation()
const tab = ref('auto-gameflow')
</script>

<style scoped>
.automation-settings :deep(.n-tabs-pane-wrapper) {
  padding-top: 8px;
}
</style>
