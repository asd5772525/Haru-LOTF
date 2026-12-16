<template>
  <NScrollbar class="h-full">
    <div class="flex flex-col gap-6">
      <SettingsSection :title="t('settings.multiWindow.auxWindow.title')">
        <SettingsRow :label="t('settings.multiWindow.auxWindow.enabled.label')" :label-width="400">
          <template #labelDescription>
            <div>{{ t('settings.multiWindow.auxWindow.enabled.description') }}</div>
            <div>
              <TranslationComponent
                :translation="t('settings.multiWindow.auxWindow.enabled.descriptionWithIcon')"
              >
                <template #icon>
                  <NIcon class="inline-block size-4 align-middle text-black dark:text-white">
                    <Window24FilledIcon />
                  </NIcon>
                </template>
              </TranslationComponent>
            </div>
          </template>
          <NSwitch
            size="small"
            :value="aws.settings.enabled"
            @update:value="(val) => wm.auxWindow.setEnabled(val)"
          />
        </SettingsRow>
        <SettingsRow
          :label="t('settings.multiWindow.auxWindow.autoShow.label')"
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
          :label="t('settings.multiWindow.auxWindow.opacity.label')"
          :label-description="t('settings.multiWindow.auxWindow.opacity.description')"
          :label-width="400"
        >
          <NSlider
            class="w-48!"
            size=""
            :min="0.3"
            :max="1"
            :step="0.01"
            :format-tooltip="(v) => `${(v * 100).toFixed()}%`"
            @update:value="(val) => wm.auxWindow.setOpacity(val)"
            :value="aws.settings.opacity"
          ></NSlider>
        </SettingsRow>
        <SettingsRow
          :label="t('settings.multiWindow.auxWindow.showSkinSelector.label')"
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
          :label="t('settings.multiWindow.auxWindow.resetWindowPosition.label')"
          :label-description="t('settings.multiWindow.auxWindow.resetWindowPosition.description')"
          :label-width="400"
        >
          <NButton
            size="small"
            type="warning"
            secondary
            @click="() => wm.auxWindow.resetPosition()"
            >{{ t('settings.multiWindow.auxWindow.resetWindowPosition.button') }}</NButton
          >
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        :title="
          as.isElevated
            ? t('settings.multiWindow.ongoingGameWindow.title')
            : t('settings.multiWindow.ongoingGameWindow.titleRequireAdmin')
        "
      >
        <SettingsRow
          :label="t('settings.multiWindow.ongoingGameWindow.enabled.label')"
          :label-description="t('settings.multiWindow.ongoingGameWindow.enabled.description')"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="ogws.settings.enabled"
            @update:value="(val) => wm.ongoingGameWindow.setEnabled(val)"
          />
        </SettingsRow>
        <SettingsRow
          :disabled="!as.nativeSupport.nativeInput.available"
          :label-width="400"
          :label="t('settings.multiWindow.ongoingGameWindow.showShortcut.label')"
          :label-description="t('settings.multiWindow.ongoingGameWindow.showShortcut.description')"
        >
          <ShortcutSelector
            :target-id="AkariOngoingGameWindow.SHOW_WINDOW_SHORTCUT_TARGET_ID"
            :shortcut-id="ogws.settings.showShortcut"
            @update:shortcut-id="(id) => wm.ongoingGameWindow.setShowShortcut(id)"
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        :title="
          as.isElevated
            ? t('settings.multiWindow.cdTimerWindow.title')
            : t('settings.multiWindow.cdTimerWindow.titleRequireAdmin')
        "
      >
        <SettingsRow
          :label="t('settings.multiWindow.cdTimerWindow.enabled.label')"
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
          :disabled="!as.nativeSupport.nativeInput.available"
          :label-width="400"
          :label="t('settings.multiWindow.cdTimerWindow.showShortcut.label')"
          :label-description="t('settings.multiWindow.cdTimerWindow.showShortcut.description')"
        >
          <ShortcutSelector
            :target-id="AkariCdTimerWindow.SHOW_WINDOW_SHORTCUT_TARGET_ID"
            :shortcut-id="ctws.settings.showShortcut"
            @update:shortcut-id="(id) => wm.cdTimerWindow.setShowShortcut(id)"
          />
        </SettingsRow>
        <SettingsRow
          :label="t('settings.multiWindow.cdTimerWindow.resetWindowPosition.label')"
          :label-description="
            t('settings.multiWindow.cdTimerWindow.resetWindowPosition.description')
          "
          :label-width="400"
        >
          <NButton
            size="small"
            type="warning"
            secondary
            @click="() => wm.cdTimerWindow.resetPosition()"
            >{{ t('settings.multiWindow.cdTimerWindow.resetWindowPosition.button') }}</NButton
          >
        </SettingsRow>
        <SettingsRow
          :label="t('settings.multiWindow.cdTimerWindow.timerType.label')"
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
          :label="t('settings.multiWindow.cdTimerWindow.reverseAdjustmentDirection.label')"
          :label-description="
            t('settings.multiWindow.cdTimerWindow.reverseAdjustmentDirection.description')
          "
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="ctws.settings.reverseAdjustmentDirection"
            @update:value="(val) => wm.cdTimerWindow.setReverseAdjustmentDirection(val)"
          />
        </SettingsRow>
        <template #footer>
          <div class="text-[11px] leading-4 text-black/50 dark:text-white/50">
            {{ t('settings.multiWindow.cdTimerWindow.description.lineA') }}
          </div>
          <div
            class="mt-0.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[11px] leading-4"
          >
            <span class="font-medium text-black/65 dark:text-white/65">{{
              t('settings.multiWindow.cdTimerWindow.description.leftClick1')
            }}</span>
            <span>{{ t('settings.multiWindow.cdTimerWindow.description.leftClick2') }}</span>
            <span class="font-medium text-black/65 dark:text-white/65">{{
              t('settings.multiWindow.cdTimerWindow.description.rightDoubleClick1')
            }}</span>
            <span>{{ t('settings.multiWindow.cdTimerWindow.description.rightDoubleClick2') }}</span>
            <span class="font-medium text-black/65 dark:text-white/65">{{
              t('settings.multiWindow.cdTimerWindow.description.wheel1')
            }}</span>
            <span>{{ t('settings.multiWindow.cdTimerWindow.description.wheel2') }}</span>
          </div>
        </template>
      </SettingsSection>
      <SettingsSection title="云顶置顶小窗">
        <SettingsRow
          label="快捷键开关小窗"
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
          label="上一个阵容"
          label-description="在「收藏的阵容 + 我的阵容」里切换小窗显示的阵容（有阵容码会顺手复制），默认 Alt+Shift+←"
          :label-width="400"
        >
          <ShortcutSelector
            :target-id="AkariTftOverlayWindow.PREV_LINEUP_SHORTCUT_TARGET_ID"
            :shortcut-id="tows.settings.prevLineupShortcut"
            @update:shortcut-id="(id) => wm.tftOverlayWindow.setPrevLineupShortcut(id)"
          />
        </SettingsRow>
        <SettingsRow label="下一个阵容" label-description="默认 Alt+Shift+→" :label-width="400">
          <ShortcutSelector
            :target-id="AkariTftOverlayWindow.NEXT_LINEUP_SHORTCUT_TARGET_ID"
            :shortcut-id="tows.settings.nextLineupShortcut"
            @update:shortcut-id="(id) => wm.tftOverlayWindow.setNextLineupShortcut(id)"
          />
        </SettingsRow>
        <SettingsRow label="不透明度" label-description="小窗整体的不透明度" :label-width="400">
          <NSlider
            class="w-48!"
            :min="0.3"
            :max="1"
            :step="0.01"
            :format-tooltip="(v) => `${(v * 100).toFixed()}%`"
            :value="tows.settings.opacity"
            @update:value="(val) => wm.tftOverlayWindow.setOpacity(val)"
          />
        </SettingsRow>
        <SettingsRow
          label="云顶对局自动弹出"
          label-description="进入云顶对局时自动显示小窗（不抢焦点），对局结束自动隐藏。游戏需用「无边框」模式，全屏独占模式下任何置顶窗口都看不到"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="tows.settings.autoShowInTft"
            @update:value="(val) => wm.tftOverlayWindow.setAutoShowInTft(val)"
          />
        </SettingsRow>
        <SettingsRow
          label="鼠标穿透"
          label-description="开启后点击小窗会落到下面的游戏里；需要拖动小窗时先关掉"
          :label-width="400"
        >
          <NSwitch
            size="small"
            :value="tows.settings.clickThrough"
            @update:value="(val) => wm.tftOverlayWindow.setClickThrough(val)"
          />
        </SettingsRow>
        <SettingsRow
          label="打开 / 关闭小窗"
          :label-description="
            tows.settings.lineup
              ? `当前阵容：${tows.settings.lineup.name}`
              : '还没有选定阵容，在云顶页的阵容上点「设为小窗阵容」'
          "
          :label-width="400"
        >
          <div class="flex gap-2">
            <NButton size="small" secondary @click="() => wm.tftOverlayWindow.toggle()">
              {{ tows.show ? '关闭' : '打开' }}
            </NButton>
            <NButton size="small" quaternary @click="() => wm.tftOverlayWindow.resetPosition()">
              重置位置
            </NButton>
          </div>
        </SettingsRow>
        <template #footer>
          <div class="text-[11px] leading-4 text-black/60 dark:text-white/70">
            小窗只显示你选定阵容的英雄和核心装备，不读取游戏画面或内存。游戏请用「无边框」窗口模式，全屏（独占）模式下任何置顶窗口都看不到。
          </div>
        </template>
      </SettingsSection>
    </div>
  </NScrollbar>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { AkariCdTimerWindow, WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import {
  AkariOngoingGameWindow,
  AkariTftOverlayWindow
} from '@renderer-shared/shards/window-manager'
import {
  useAuxWindowStore,
  useCdTimerWindowStore,
  useOngoingGameWindowStore,
  useTftOverlayWindowStore
} from '@renderer-shared/shards/window-manager/store'
import { Window24Filled as Window24FilledIcon } from '@vicons/fluent'
import { TranslationComponent, useTranslation } from 'i18next-vue'
import { NButton, NIcon, NRadio, NRadioGroup, NScrollbar, NSlider, NSwitch } from 'naive-ui'
import { computed } from 'vue'

import ShortcutSelector from '@main-window/components/ShortcutSelector.vue'

const { t } = useTranslation()

const as = useAppCommonStore()
const aws = useAuxWindowStore()
const ogws = useOngoingGameWindowStore()
const ctws = useCdTimerWindowStore()
const tows = useTftOverlayWindowStore()

const overlayShortcutDesc = computed(() => {
  const backend =
    tows.shortcutBackend === 'akari'
      ? '（已用管理员键盘钩子注册，游戏内可用）'
      : tows.shortcutBackend === 'electron'
        ? '（非管理员：已用系统热键注册）'
        : '（未注册：快捷键为空或被其它程序占用）'
  return `默认 Alt + Shift + T${backend}`
})

const wm = useInstance(WindowManagerRenderer)
</script>
