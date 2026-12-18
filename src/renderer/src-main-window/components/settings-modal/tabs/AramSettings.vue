<template>
  <div class="flex flex-col gap-6">
    <h4 class="settings-group-title">选人</h4>
    <SettingsSection>
      <SettingsRow
        data-sid="aram.autoJump"
        label="选人时自动跳转到大乱斗页"
        label-description="进入选人阶段后自动切到大乱斗页，并跟着你选的英雄显示出装和海克斯强化"
        :label-width="400"
      >
        <NSwitch v-model:value="opggs.frontendSettings.autoJumpInChampSelect" size="small" />
      </SettingsRow>
      <SettingsRow
        data-sid="aram.flashTaskbar"
        label="选人时不弹出主窗口，只闪烁任务栏"
        label-description="主窗口在后台或最小化时，只让任务栏图标闪烁提醒，不遮挡客户端；关闭后会把主窗口显示出来"
        :label-width="400"
        :disabled="!opggs.frontendSettings.autoJumpInChampSelect"
      >
        <NSwitch
          v-model:value="opggs.frontendSettings.flashInsteadOfShowInChampSelect"
          :disabled="!opggs.frontendSettings.autoJumpInChampSelect"
          size="small"
        />
      </SettingsRow>
    </SettingsSection>
    <AutoGameflow :sections="['aramTeamSide']" />

    <h4 class="settings-group-title">自动选人</h4>
    <SettingsSection
      data-sid="aram.autoSelect"
      footer="顶栏的「自动选人」开关是「本局暂停」：关掉只影响这一局，下面的配置不变。"
    >
      <template #header>
        <span class="settings-section-title">自动选人 / 禁用</span>
        <span class="settings-row-topbar">顶栏</span>
      </template>
      <div class="p-3">
        <AutoSelectEditor />
      </div>
    </SettingsSection>

    <h4 class="settings-group-title">符文与技能</h4>
    <SettingsSection
      footer="推荐来自大乱斗页当前显示的数据（第一套）；符文只写自己的「[Haru]」页，不覆盖你的其它页。自动设置后你手动改过的，这一局不再动。"
    >
      <SettingsRow
        data-sid="aram.autoLoadout"
        label="英雄确定后自动换符文和召唤师技能"
        label-description="极地大乱斗 / 海克斯大乱斗：英雄确定（含替补席换人、重随）后自动设置召唤师技能，并写入「[Haru]」符文页"
        :label-width="400"
      >
        <NSwitch v-model:value="aramAutoLoadoutEnabled" size="small" />
      </SettingsRow>
      <SettingsRow
        data-sid="aram.flashPosition"
        :label="t('opgg.view.settings.flashPosition.label')"
        :label-description="t('opgg.view.settings.flashPosition.description')"
        :label-width="400"
      >
        <NRadioGroup
          size="small"
          :value="opggs.savedPreferences.flashPosition"
          @update:value="(v) => opgg.updatePreferences({ flashPosition: v })"
        >
          <NFlex :size="4">
            <NRadio value="d">D</NRadio>
            <NRadio value="f">F</NRadio>
            <NRadio value="auto">{{ t('opgg.view.settings.flashPosition.auto') }}</NRadio>
          </NFlex>
        </NRadioGroup>
      </SettingsRow>
      <SettingsRow
        data-sid="aram.autoItems"
        label="自动注入推荐出装"
        label-description="大乱斗 / 海克斯大乱斗，以及无限火力、克隆、极限闪击等娱乐模式，英雄确定后（含替补席换英雄、重随）把推荐出装写进客户端装备页，每个流派一套，如「[Haru] 厄运小姐 · AD 暴击」「… · AP 法强」，只在这个模式的地图显示。数据：大乱斗国服掌盟优先、没有再用 OP.GG；娱乐模式有 OP.GG 模式数据就用，没有用大乱斗出装。只替换 Haru 自己的装备页，你自己的不动；斗魂竞技场不写"
        :label-width="400"
      >
        <NSwitch v-model:value="aramAutoItemSetEnabled" size="small" />
      </SettingsRow>
      <SettingsRow
        data-sid="aram.itemSetLimit"
        label="每个英雄最多写入 N 套"
        label-description="不同流派（AP / AD 暴击 / 坦克…）各写一套，按出场排序，超出的不写。选人页「导入装备页」也按这个数"
        :label-width="400"
      >
        <NInputNumber
          :value="itemSetsPerChampion"
          size="small"
          :min="1"
          :max="5"
          :precision="0"
          style="width: 96px"
          @update:value="(v) => (itemSetsPerChampion = clampItemSetLimit(v ?? 3))"
        />
      </SettingsRow>
      <SettingsRow
        data-sid="aram.augmentOverlay"
        label="对局中置顶显示推荐海克斯"
        label-description="大乱斗 / 海克斯大乱斗对局开始时，在游戏上方的置顶小窗（和云顶小窗同一个，Alt+Shift+T 开关）显示这个英雄的推荐海克斯：按品质分组、S→C 排序，带简短理由。只显示，不点击游戏；游戏需用无边框模式"
        :label-width="400"
      >
        <NSwitch v-model:value="aramAugmentOverlayEnabled" size="small" />
      </SettingsRow>
    </SettingsSection>
    <SettingsSection
      title="按英雄自定义（覆盖推荐）"
      footer="原「自动英雄配置」。开着时，给某个英雄配过的符文 / 技能优先于推荐；关掉后配置保留但不生效，全部按推荐来。"
    >
      <SettingsRow
        data-sid="aram.champOverride"
        label="按英雄自定义（覆盖推荐）"
        label-description="为常玩的英雄预设符文页和召唤师技能，锁定英雄后自动换上；没配过的英雄仍按推荐"
        :label-width="400"
      >
        <NSwitch
          :value="acs.settings.enabled"
          size="small"
          @update:value="(v) => ac.setEnabled(v)"
        />
      </SettingsRow>
      <SettingsRow
        :label="t('automation.champConfig.configure.label')"
        :disabled="!acs.settings.enabled"
        :label-width="260"
        align="start"
      >
        <ChampionConfig />
      </SettingsRow>
    </SettingsSection>
    <SettingsAdvanced id="aram-loadout-adv" title="符文与技能 · 高级" summary="旧版 OP.GG 写入方式">
      <SettingsSection
        footer="只在上面「自动换符文和召唤师技能」关闭时生效：用 OP.GG 旧方式写入（会新建或改当前符文页）。一般不用开。"
      >
        <SettingsRow
          data-sid="aram.legacyOpgg"
          label="旧版 OP.GG 方式写入符文 / 技能"
          :label-width="400"
          :disabled="aramAutoLoadoutEnabled"
        >
          <NFlex :size="12">
            <NCheckbox
              :disabled="aramAutoLoadoutEnabled"
              v-model:checked="opggs.frontendSettings.autoApplyRunes"
              >符文</NCheckbox
            >
            <NCheckbox
              :disabled="aramAutoLoadoutEnabled"
              v-model:checked="opggs.frontendSettings.autoApplySpells"
              >召唤师技能</NCheckbox
            >
          </NFlex>
        </SettingsRow>
      </SettingsSection>
    </SettingsAdvanced>

    <h4 class="settings-group-title">战绩与对局</h4>
    <SettingsSection title="战绩页面">
      <SettingsRow
        data-sid="aram.refreshAfterGame"
        label="对局结束后刷新战绩"
        :label-description="t('settings.matchHistory.refreshTabsAfterGameEnds.description')"
        :label-width="400"
      >
        <NSwitch size="small" v-model:value="pts.frontendSettings.refreshTabsAfterGameEnds" />
      </SettingsRow>
      <SettingsRow
        data-sid="aram.loadCount"
        label="战绩加载数量"
        :label-description="t('settings.matchHistory.loadCount.description')"
        :label-width="400"
      >
        <NSelect
          class="w-30!"
          size="small"
          v-model:value="pts.frontendSettings.loadCount"
          :options="pageSizeOptions"
        />
      </SettingsRow>
    </SettingsSection>
    <OngoingGameSettings part="main" />
    <SettingsAdvanced
      id="aram-og-adv"
      title="战绩与对局 · 高级"
      summary="并发请求数、对局详情加载数量、队列筛选偏好"
    >
      <OngoingGameSettings part="advanced" />
    </SettingsAdvanced>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import { useInstance } from '@renderer-shared/shards'
import { AutoChampConfigRenderer } from '@renderer-shared/shards/auto-champ-config'
import { useAutoChampConfigStore } from '@renderer-shared/shards/auto-champ-config/store'
import { useTranslation } from 'i18next-vue'
import { NCheckbox, NFlex, NInputNumber, NRadio, NRadioGroup, NSelect, NSwitch } from 'naive-ui'

import { usePageSizeOptions } from '@main-window/shards/player-tabs'
import { usePlayerTabsStore } from '@main-window/shards/player-tabs/store'
import { OpggRenderer } from '@main-window/shards/opgg'
import { useOpggStore } from '@main-window/shards/opgg/store'
import { aramAutoLoadoutEnabled } from '@main-window/views/aram/auto-loadout'
import {
  aramAugmentOverlayEnabled,
  aramAutoItemSetEnabled,
  itemSetsPerChampion
} from '@main-window/composables/haru-prefs'
import { clampItemSetLimit } from '@shared/haru/item-sets'
import AutoGameflow from '@main-window/views/automation/AutoGameflow.vue'
import AutoSelectEditor from '@main-window/views/automation/AutoSelectEditor.vue'
import ChampionConfig from '@main-window/views/automation/components/auto-champ-config/ChampionConfig.vue'

import OngoingGameSettings from '../OngoingGameSettings.vue'
import SettingsAdvanced from '../SettingsAdvanced.vue'

const { t } = useTranslation()

const opggs = useOpggStore()
const opgg = useInstance(OpggRenderer)
const acs = useAutoChampConfigStore()
const ac = useInstance(AutoChampConfigRenderer)
const pts = usePlayerTabsStore()
const pageSizeOptions = usePageSizeOptions()
</script>
