<template>
  <div class="flex flex-col gap-6">
    <h4 class="settings-group-title">主窗口</h4>
    <SettingsSection>
      <SettingsRow
        data-sid="win.commandBarHotkey"
        label="命令栏快捷键"
        label-description="顶栏命令栏常驻，直接点就能用；在主窗口里按这个键也能把光标放进去。点输入框后按下想要的组合键，清空 = 不用快捷键"
        :label-width="400"
      >
        <div class="flex items-center gap-2">
          <input
            class="hotkey-input"
            readonly
            :value="recordingHotkey ? '请按组合键…' : commandBarHotkey || '未设置'"
            @focus="recordingHotkey = true"
            @blur="recordingHotkey = false"
            @keydown.prevent="onHotkeyKeydown"
          />
          <NButton v-if="commandBarHotkey" size="tiny" quaternary @click="commandBarHotkey = ''">清空</NButton>
          <NButton v-if="commandBarHotkey !== 'Ctrl+K'" size="tiny" quaternary @click="commandBarHotkey = 'Ctrl+K'">
            恢复 Ctrl+K
          </NButton>
        </div>
      </SettingsRow>
    </SettingsSection>

    <h4 class="settings-group-title">大厅助手</h4>
    <SettingsSection footer="大厅 / 选人时贴在客户端旁边的小窗（替补席胜率、皮肤设置器）。和云顶的「置顶小窗」不是一个窗口，后者在「云顶」页签。">
      <SettingsRow data-sid="win.auxEnabled" label="启用大厅助手小窗" :label-width="400">
        <template #labelDescription>
          <div>{{ t('settings.multiWindow.auxWindow.enabled.description') }}</div>
        </template>
        <NSwitch
          size="small"
          :value="aws.settings.enabled"
          @update:value="(val) => wm.auxWindow.setEnabled(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.auxAutoShow"
        label="自动弹出和关闭"
        :label-description="t('settings.multiWindow.auxWindow.autoShow.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="aws.settings.autoShow"
          @update:value="(val) => wm.auxWindow.setAutoShow(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.auxOpacity"
        label="大厅助手不透明度"
        :label-description="t('settings.multiWindow.auxWindow.opacity.description')"
        :label-width="400"
      >
        <NSlider
          class="w-48!"
          :min="0.3"
          :max="1"
          :step="0.01"
          :format-tooltip="(v) => `${(v * 100).toFixed()}%`"
          @update:value="(val) => wm.auxWindow.setOpacity(val)"
          :value="aws.settings.opacity"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.auxSkin"
        label="皮肤设置器"
        :label-description="t('settings.multiWindow.auxWindow.showSkinSelector.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="aws.settings.showSkinSelector"
          @update:value="(val) => wm.auxWindow.setShowSkinSelector(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.auxReset"
        label="重置大厅助手位置"
        :label-description="t('settings.multiWindow.auxWindow.resetWindowPosition.description')"
        :label-width="400"
      >
        <NButton size="small" type="warning" secondary @click="() => wm.auxWindow.resetPosition()">
          {{ t('settings.multiWindow.auxWindow.resetWindowPosition.button') }}
        </NButton>
      </SettingsRow>
    </SettingsSection>

    <h4 class="settings-group-title">对局叠加窗口</h4>
    <SettingsSection :footer="as.isElevated ? undefined : '需要以管理员身份运行才能在游戏内显示'">
      <SettingsRow
        data-sid="win.ogWindow"
        label="启用对局叠加窗口"
        :label-description="t('settings.multiWindow.ongoingGameWindow.enabled.description')"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="ogws.settings.enabled"
          @update:value="(val) => wm.ongoingGameWindow.setEnabled(val)"
        />
      </SettingsRow>
    </SettingsSection>

    <h4 class="settings-group-title">快捷键</h4>
    <SettingsSection footer="所有快捷键都在这里。云顶小窗的快捷键在非管理员时用系统热键注册。">
      <SettingsRow
        data-sid="win.keyOverlay"
        label="开关云顶小窗"
        :label-description="overlayShortcutDesc"
        :label-width="400"
      >
        <ShortcutSelector
          :target-id="AkariTftOverlayWindow.SHOW_WINDOW_SHORTCUT_TARGET_ID"
          :shortcut-id="tows.settings.showShortcut"
          @update:shortcut-id="(id) => wm.tftOverlayWindow.setShowShortcut(id)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.keyPrev"
        label="小窗上一个阵容"
        label-description="在「收藏的阵容 + 我的阵容」里切换小窗显示的阵容（有阵容码会顺手复制），默认 Alt+Shift+←"
        :label-width="400"
      >
        <ShortcutSelector
          :target-id="AkariTftOverlayWindow.PREV_LINEUP_SHORTCUT_TARGET_ID"
          :shortcut-id="tows.settings.prevLineupShortcut"
          @update:shortcut-id="(id) => wm.tftOverlayWindow.setPrevLineupShortcut(id)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.keyNext"
        label="小窗下一个阵容"
        label-description="默认 Alt+Shift+→"
        :label-width="400"
      >
        <ShortcutSelector
          :target-id="AkariTftOverlayWindow.NEXT_LINEUP_SHORTCUT_TARGET_ID"
          :shortcut-id="tows.settings.nextLineupShortcut"
          @update:shortcut-id="(id) => wm.tftOverlayWindow.setNextLineupShortcut(id)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="win.keyOgWindow"
        :disabled="!as.nativeSupport.nativeInput.available"
        label="显示对局叠加窗口"
        :label-description="t('settings.multiWindow.ongoingGameWindow.showShortcut.description')"
        :label-width="400"
      >
        <ShortcutSelector
          :target-id="AkariOngoingGameWindow.SHOW_WINDOW_SHORTCUT_TARGET_ID"
          :shortcut-id="ogws.settings.showShortcut"
          @update:shortcut-id="(id) => wm.ongoingGameWindow.setShowShortcut(id)"
        />
      </SettingsRow>
    </SettingsSection>

    <SettingsAdvanced
      id="win-cdtimer"
      title="技能计时器窗口"
      summary="召唤师峡谷用的召唤师技能计时器，默认关闭（含它自己的快捷键）"
    >
      <SettingsSection
        :title="as.isElevated ? '技能计时器窗口' : '技能计时器窗口（需要管理员权限）'"
      >
        <SettingsRow
          data-sid="win.cdEnabled"
          label="启用技能计时器窗口"
          :label-description="t('settings.multiWindow.cdTimerWindow.enabled.description')"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="ctws.settings.enabled"
            @update:value="(val) => wm.cdTimerWindow.setEnabled(val)"
          />
        </SettingsRow>
        <SettingsRow
          data-sid="win.cdKey"
          :disabled="!as.nativeSupport.nativeInput.available"
          label="计时器窗口快捷键"
          :label-description="t('settings.multiWindow.cdTimerWindow.showShortcut.description')"
          :label-width="400"
        >
          <ShortcutSelector
            :target-id="AkariCdTimerWindow.SHOW_WINDOW_SHORTCUT_TARGET_ID"
            :shortcut-id="ctws.settings.showShortcut"
            @update:shortcut-id="(id) => wm.cdTimerWindow.setShowShortcut(id)"
          />
        </SettingsRow>
        <SettingsRow
          data-sid="win.cdReset"
          label="重置计时器窗口位置"
          :label-description="t('settings.multiWindow.cdTimerWindow.resetWindowPosition.description')"
          :label-width="400"
        >
          <NButton size="small" type="warning" secondary @click="() => wm.cdTimerWindow.resetPosition()">
            {{ t('settings.multiWindow.cdTimerWindow.resetWindowPosition.button') }}
          </NButton>
        </SettingsRow>
        <SettingsRow
          data-sid="win.cdType"
          label="计时器类型"
          :label-description="t('settings.multiWindow.cdTimerWindow.timerType.description')"
          :label-width="400"
        >
          <NRadioGroup
            size="small"
            :value="ctws.settings.timerType"
            @update:value="(val) => wm.cdTimerWindow.setTimerType(val)"
          >
            <div class="flex flex-wrap justify-end gap-x-3 gap-y-1">
              <NRadio value="countdown">{{
                t('settings.multiWindow.cdTimerWindow.timerType.options.countdown')
              }}</NRadio>
              <NRadio value="countup">{{
                t('settings.multiWindow.cdTimerWindow.timerType.options.countup')
              }}</NRadio>
            </div>
          </NRadioGroup>
        </SettingsRow>
        <SettingsRow
          data-sid="win.cdReverse"
          label="反转时间调整方向"
          :label-description="t('settings.multiWindow.cdTimerWindow.reverseAdjustmentDirection.description')"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="ctws.settings.reverseAdjustmentDirection"
            @update:value="(val) => wm.cdTimerWindow.setReverseAdjustmentDirection(val)"
          />
        </SettingsRow>
        <template #footer>
          <div class="text-xs leading-4">
            {{ t('settings.multiWindow.cdTimerWindow.description.lineA') }}
            {{ t('settings.multiWindow.cdTimerWindow.description.leftClick1') }}
            {{ t('settings.multiWindow.cdTimerWindow.description.leftClick2') }}；
            {{ t('settings.multiWindow.cdTimerWindow.description.rightDoubleClick1') }}
            {{ t('settings.multiWindow.cdTimerWindow.description.rightDoubleClick2') }}；
            {{ t('settings.multiWindow.cdTimerWindow.description.wheel1') }}
            {{ t('settings.multiWindow.cdTimerWindow.description.wheel2') }}
          </div>
        </template>
      </SettingsSection>
    </SettingsAdvanced>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import {
  AkariCdTimerWindow,
  AkariOngoingGameWindow,
  AkariTftOverlayWindow,
  WindowManagerRenderer
} from '@renderer-shared/shards/window-manager'
import {
  useAuxWindowStore,
  useCdTimerWindowStore,
  useOngoingGameWindowStore,
  useTftOverlayWindowStore
} from '@renderer-shared/shards/window-manager/store'
import { useTranslation } from 'i18next-vue'
import { NButton, NRadio, NRadioGroup, NSlider, NSwitch } from 'naive-ui'
import { computed, ref } from 'vue'

import ShortcutSelector from '@main-window/components/ShortcutSelector.vue'
import { commandBarHotkey } from '@main-window/composables/haru-prefs'
import { hotkeyFromEvent } from '@shared/haru/command-bar'

import SettingsAdvanced from '../SettingsAdvanced.vue'

const { t } = useTranslation()

// 1.6.63：录命令栏快捷键（Esc 取消，Backspace / Delete 清空）
const recordingHotkey = ref(false)
const onHotkeyKeydown = (e: KeyboardEvent) => {
  const el = e.target as HTMLInputElement
  if (e.key === 'Escape') return el.blur()
  if (e.key === 'Backspace' || e.key === 'Delete') {
    commandBarHotkey.value = ''
    return el.blur()
  }
  const k = hotkeyFromEvent(e)
  if (!k) return
  commandBarHotkey.value = k
  el.blur()
}
const as = useAppCommonStore()
const aws = useAuxWindowStore()
const ogws = useOngoingGameWindowStore()
const ctws = useCdTimerWindowStore()
const tows = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)

const overlayShortcutDesc = computed(() => {
  const backend =
    tows.shortcutBackend === 'akari'
      ? '（已用管理员键盘钩子注册，游戏内可用）'
      : tows.shortcutBackend === 'electron'
        ? '（非管理员：已用系统热键注册）'
        : '（未注册：快捷键为空或被其它程序占用）'
  return `默认 Alt + Shift + T${backend}`
})
</script>

<style scoped>
.hotkey-input {
  width: 140px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid rgba(212, 175, 55, 0.3);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
  color: #ece6d6;
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 12px;
  outline: none;
  cursor: pointer;
}
.hotkey-input:focus {
  border-color: var(--la-teal, #3fd0c2);
}
</style>
