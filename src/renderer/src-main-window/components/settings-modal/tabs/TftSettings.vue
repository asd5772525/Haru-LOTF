<template>
  <div class="flex flex-col gap-6">
    <h4 class="settings-group-title">阵容</h4>
    <SettingsSection>
      <SettingsRow
        data-sid="tft.density"
        label="列表密度"
        label-description="影响云顶阵容列表的行距和头像大小"
        :label-width="400"
      >
        <NRadioGroup
          size="small"
          :value="muis.frontendSettings.listDensity"
          @update:value="(v) => (muis.frontendSettings.listDensity = v)"
        >
          <NRadio value="comfortable">舒适</NRadio>
          <NRadio value="compact">紧凑</NRadio>
        </NRadioGroup>
      </SettingsRow>
      <SettingsRow
        data-sid="tft.lineupAge"
        label="公众号文章只收近几天"
        label-description="导入公众号文章 / 合集时按发布时间，超出的直接跳过；手动粘贴的阵容码不受影响。1.6.42 起腾讯攻略（专家推荐）不再按天数过滤，改为显示当前版本全部并标更新日期"
        :label-width="400"
      >
        <NSelect
          class="w-40!"
          size="small"
          :value="lineupMaxAge"
          :options="lineupMaxAgeOptions"
          @update:value="(v) => (lineupMaxAge = v)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="tft.collapseSameCode"
        label="相同阵容码自动折叠"
        label-description="不同来源（腾讯阵容库、公众号、我的阵容）里阵容码或英雄完全相同的，只显示评级最高 / 最新的一张，旁边写「另有 N 个相同阵容码」，点开能看其它来源；不删除任何阵容"
        :label-width="400"
      >
        <NSwitch v-model:value="collapseSameCode" size="small" />
      </SettingsRow>
    </SettingsSection>

    <h4 class="settings-group-title">置顶小窗</h4>
    <SettingsSection
      footer="小窗只显示你选定阵容的英雄和核心装备，不读取游戏画面或内存。游戏请用「无边框」窗口模式，全屏（独占）模式下任何置顶窗口都看不到。打开 / 收起小窗用顶栏按钮或快捷键（设置 → 小窗与快捷键）。"
    >
      <SettingsRow
        data-sid="tft.overlayAutoShow"
        label="云顶对局自动弹出小窗"
        topbar
        label-description="进入云顶对局时自动显示小窗（不抢焦点），对局结束自动隐藏"
        :label-width="400"
      >
        <NSwitch
          size="small"
          :value="tows.settings.autoShowInTft"
          @update:value="(val) => wm.tftOverlayWindow.setAutoShowInTft(val)"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="tft.overlayOpacity"
        label="小窗不透明度"
        label-description="小窗整体的不透明度"
        :label-width="400"
      >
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
        data-sid="tft.overlayClickThrough"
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
        data-sid="tft.overlayReset"
        label="重置小窗位置"
        :label-description="
          tows.settings.lineup
            ? `当前阵容：${tows.settings.lineup.name}`
            : '还没有选定阵容，在云顶页的阵容上点「设为小窗阵容」'
        "
        :label-width="400"
      >
        <NButton size="small" secondary @click="() => wm.tftOverlayWindow.resetPosition()">
          重置位置
        </NButton>
      </SettingsRow>
    </SettingsSection>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { WindowManagerRenderer } from '@renderer-shared/shards/window-manager'
import { useTftOverlayWindowStore } from '@renderer-shared/shards/window-manager/store'
import { NButton, NRadio, NRadioGroup, NSelect, NSlider, NSwitch } from 'naive-ui'

import { useMainWindowUiStore } from '@main-window/shards/main-window-ui/store'
import { collapseSameCode } from '@main-window/views/tft/use-lineup-collapse'
import { lineupMaxAge, lineupMaxAgeOptions } from '@main-window/views/tft/use-lineup-age'

const muis = useMainWindowUiStore()
const tows = useTftOverlayWindowStore()
const wm = useInstance(WindowManagerRenderer)
</script>
