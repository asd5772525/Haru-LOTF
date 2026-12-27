<template>
  <SettingsSection title="自动领取">
    <SettingsRow
      label="自动领取奖励、任务和活动通行证"
      label-description="登录后和每局结束后自动领。活动从客户端实时读取，新活动无需更新软件。需要自选的奖励不会替你选，留在下方手动领。"
      :label-width="320"
    >
      <div class="flex items-center gap-2">
        <NButton
          size="small"
          secondary
          :loading="claiming"
          :disabled="!lcs.isConnected"
          @click="claimNow"
        >
          立即领取
        </NButton>
        <NSwitch
          size="small"
          :value="ams.settings.autoClaimEnabled"
          @update:value="(v: boolean) => am.setAutoClaimEnabled(v)"
        />
      </div>
    </SettingsRow>
    <div v-if="last" class="claim-last la-meta text-xs leading-relaxed">
      上次{{ last.automated ? '自动' : '手动' }}领取于
      {{ new Date(last.at).toLocaleString('zh-CN', { hour12: false }) }}：
      <template v-if="last.claimed.length">{{ last.claimed.join('，') }}</template>
      <template v-else>没有可领的</template>
      <template v-if="last.manual">；{{ last.manual }} 项需要你自己选</template>
      <span v-if="last.errors.length" class="text-yellow-500"
        >；部分失败：{{ last.errors.join('；') }}</span
      >
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AutoMiscRenderer } from '@renderer-shared/shards/auto-misc'
import { useAutoMiscStore } from '@renderer-shared/shards/auto-misc/store'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { NButton, NSwitch, useMessage } from 'naive-ui'
import { computed, ref } from 'vue'

const am = useInstance(AutoMiscRenderer)
const ams = useAutoMiscStore()
const lcs = useLeagueClientStore()
const message = useMessage()

const last = computed(() => ams.state.lastAutoClaim)
const claiming = ref(false)

const claimNow = async () => {
  claiming.value = true
  try {
    const r = await am.claimAllNow()
    if (r?.claimed?.length) message.success(`已领取 ${r.claimed.length} 项`)
    else message.info('没有可以自动领取的')
  } catch (e: any) {
    message.warning(`领取失败：${e?.message ?? e}`)
  } finally {
    claiming.value = false
  }
}
</script>

<style scoped>
/* 1.6.72：上次领取记录和上面的开关对齐，不再贴着左边框 */
.claim-last {
  padding: 8px var(--settings-row-x-padding, 12px) 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
</style>
