<template>
  <div class="flex flex-col gap-6">
    <h4 class="settings-group-title">匹配与接受</h4>
    <AutoGameflow :sections="['readyCheck', 'autoReconnect']" />

    <h4 class="settings-group-title">对局结束</h4>
    <AutoGameflow :sections="['autoHonor', 'playAgain']" />

    <h4 class="settings-group-title">组队与社交</h4>
    <SettingsAdvanced
      id="auto-social"
      title="组队与社交"
      summary="自动匹配、房主转交、房间邀请、自动回复、邀请好友"
    >
      <AutoGameflow :sections="['autoMatchmaking', 'leader', 'invitations']" />
      <AutoMisc />
    </SettingsAdvanced>
  </div>
</template>

<script setup lang="ts">
import AutoGameflow from '@main-window/views/automation/AutoGameflow.vue'
import AutoMisc from '@main-window/views/automation/AutoMisc.vue'

import SettingsAdvanced from '../SettingsAdvanced.vue'
</script>
