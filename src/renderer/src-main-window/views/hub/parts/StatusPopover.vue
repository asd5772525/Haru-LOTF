<template>
  <!-- 1.6.104：从 HubTopBar 拆出 —— 在线状态胶囊 + 签名 + 点开的状态气泡 -->
  <div ref="rootEl" class="who__status">
    <button class="avail" :class="`is-${availability?.tone ?? 'off'}`" @click="open = !open">
      <i class="dot" />{{ availability?.label ?? '状态' }} ▾
    </button>
    <button class="sig" @click="open = !open">
      {{ lcs.chat.me?.statusMessage ? `「${lcs.chat.me.statusMessage}」` : '写个签名' }}
    </button>
    <div v-if="open" class="pop">
      <div class="pop__title">在线状态</div>
      <button
        v-for="a in HUB_AVAILABILITY_SELECTABLE"
        :key="a.value"
        class="pop__item"
        :class="{ 'is-on': lcs.chat.me?.availability === a.value }"
        @click="setAvailability(a.value)"
      >
        <i class="dot" :class="`is-${a.tone}`" />{{ a.label }}
      </button>
      <div class="pop__title">签名</div>
      <div class="pop__msg">
        <input
          v-model="statusMsg"
          maxlength="60"
          placeholder="好友能看到"
          @keydown.enter="saveStatusMsg"
        />
        <button @click="saveStatusMsg">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { HUB_AVAILABILITY_SELECTABLE, availabilityLabel } from '@shared/haru/hub'
import type { AvailabilityType } from '@shared/http-api-axios-helper/league-client/chat'
import { onClickOutside } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { pushLog } from '@main-window/composables/haru-log'
import { errText } from './hub-utils'

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const message = useMessage()

const availability = computed(() =>
  lcs.isConnected ? availabilityLabel(lcs.chat.me?.availability) : null
)
const open = ref(false)
const rootEl = ref<HTMLElement>()
onClickOutside(rootEl, () => (open.value = false))
const statusMsg = ref('')
watch(
  () => lcs.chat.me?.statusMessage,
  (m) => (statusMsg.value = m ?? ''),
  { immediate: true }
)
const setAvailability = async (v: AvailabilityType) => {
  try {
    await lc.api.chat.changeAvailability(v)
    pushLog('STATUS', `在线状态 → ${availabilityLabel(v)?.label ?? v}`, 'info')
  } catch (e) {
    message.warning(`修改在线状态失败：${errText(e)}`)
  }
  open.value = false
}
const saveStatusMsg = async () => {
  try {
    await lc.api.chat.setChatStatusMessage(statusMsg.value.trim())
    message.success('签名已更新')
    open.value = false
  } catch (e) {
    message.warning(`修改签名失败：${errText(e)}`)
  }
}
</script>

<style scoped src="./hub-pop.css"></style>
<style scoped>
.who__status {
  position: relative;
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 3px;
  font-size: 12px;
}
.avail,
.sig {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--rg-ink);
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 10px;
  cursor: pointer;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 4px;
  background: #888;
}
/* 1.6.104：状态点走全局状态色变量（略降饱和） */
.is-ok .dot,
.dot.is-ok {
  background: var(--la-ok);
}
.is-warn .dot,
.dot.is-warn {
  background: var(--la-warn);
}
.is-bad .dot,
.dot.is-bad {
  background: var(--la-err);
}
.is-dim .dot,
.dot.is-dim {
  background: var(--la-info);
}
</style>
