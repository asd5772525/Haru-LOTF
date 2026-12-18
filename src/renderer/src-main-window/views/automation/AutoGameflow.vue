<template>
  <!-- 1.6.35：只作为设置页里的分组用，sections 决定显示哪几组（不传 = 全部） -->
  <div class="flex flex-col gap-6">
        <SettingsSection
          v-if="show('readyCheck')"
          :title="t('automation.gameflow.sections.readyCheck')"
          :footer="`${t('automation.gameflow.autoAcceptEnabled.footer')} 云顶之弈（独立客户端）也生效：识别到「对局已找到」后替你接受，需要英雄联盟客户端保持登录；云顶确认只有约 10 秒，云顶不用接受延时、看到确认框立即接受。接受后主窗口会弹提示。`"
        >
          <SettingsRow
            data-sid="auto.accept"
            label="自动接受对局"
            topbar
            :label-description="t('automation.gameflow.autoAcceptEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoAcceptEnabled"
              @update:value="(val) => shard.setAutoAcceptEnabled(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            data-sid="auto.acceptDelay"
            :label="t('automation.gameflow.autoAcceptDelaySeconds.label')"
            :label-description="t('automation.gameflow.autoAcceptDelaySeconds.description')"
            :label-width="260"
          >
            <NInputNumber
              class="w-25!"
              :value="store.settings.autoAcceptDelaySeconds"
              @update:value="(value) => shard.setAutoAcceptDelaySeconds(value || 0)"
              :min="0"
              :max="10"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            data-sid="auto.tftScreenClick"
            label="画面点击兜底（云顶）"
            label-description="默认关闭。云顶接受后确认框还在、或接受请求失败时，读取云顶窗口画面并模拟点击「接受」按钮（仅 Windows，只点这一个按钮，每局最多 2 次）。"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.tftScreenClickFallback"
              @update:value="(val) => shard.setTftScreenClickFallback(val)"
              size="small"
            />
          </SettingsRow>
          <div
            class="text-xs leading-5 text-amber-300/90 -mt-2"
          >
            风险：这是本软件唯一读取游戏画面并模拟鼠标点击的功能，不在 Riot / 腾讯允许的第三方工具范围内，可能被反作弊识别、导致账号处罚。只在本机接口接受失败时才会用到；不需要就保持关闭。
            <span v-if="tftScreenFallbackUnavailable" class="block text-red-300/90">
              当前不可用：{{ tftScreenFallbackUnavailable }}
            </span>
          </div>
          <SettingsRow
            v-if="store.settings.tftScreenClickFallback"
            data-sid="auto.tftScreenClickFrames"
            label="保存未识别的画面（诊断）"
            label-description="默认关闭：画面只截确认框所在的一块区域，只在内存里用完即丢，不写入硬盘。打开后，没认出「接受」按钮时把这块区域存成一张图片（只保留最后一张），方便导出诊断；关闭时会删掉已存的图片。"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.tftScreenClickSaveFrames"
              @update:value="(val) => shard.setTftScreenClickSaveFrames(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            data-sid="auto.tftAcceptSound"
            label="云顶自动接受成功音效"
            label-description="云顶自动接受成功时播放和「连接成功」相同的音效（提示音 + 英文语音 “Connection established. All systems online.”，约 4 秒；音量跟「设置 › 通用 › 连接成功音效」一致）"
            :label-width="260"
          >
            <NSwitch v-model:value="tftAcceptSoundEnabled" size="small" />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('autoHonor')"
          :title="t('automation.gameflow.sections.autoHonor')">
          <SettingsRow
            data-sid="auto.honor"
            label="自动点赞"
            :label-description="t('automation.gameflow.autoHonorEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoHonorEnabled"
              @update:value="(val) => shard.setAutoHonorEnabled(val)"
              size="small"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('playAgain')"
          :title="t('automation.gameflow.sections.playAgain')">
          <SettingsRow data-sid="auto.playAgain" label="自动返回房间" :label-width="260">
            <template #labelDescription>
              <TranslationComponent
                :translation="t('automation.gameflow.playAgainEnabled.description.full')"
              >
                <template #autoHonor>
                  <NCheckbox
                    class="mx-0.5 text-[13px]"
                    size="small"
                    :checked="store.settings.autoHonorEnabled"
                    @update:checked="(val) => shard.setAutoHonorEnabled(val)"
                  >
                    {{ t('automation.gameflow.playAgainEnabled.description.part2') }}
                  </NCheckbox>
                </template>
              </TranslationComponent>
            </template>
            <NSwitch
              :value="store.settings.playAgainEnabled"
              @update:value="(val) => shard.setPlayAgainEnabled(val)"
              size="small"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('autoMatchmaking')"
          :title="t('automation.gameflow.sections.autoMatchmaking')">
          <SettingsRow
            data-sid="auto.matchmaking"
            label="自动匹配"
            :label-description="t('automation.gameflow.autoMatchmakingEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoMatchmakingEnabled"
              @update:value="(val) => shard.setAutoMatchmakingEnabled(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.autoMatchmakingMinimumMembers.label')"
            :label-description="
              t('automation.gameflow.autoMatchmakingMinimumMembers.description', {
                members: store.settings.autoMatchmakingMinimumMembers
              })
            "
            :label-width="260"
          >
            <NInputNumber
              class="w-25!"
              :value="store.settings.autoMatchmakingMinimumMembers"
              @update:value="(val) => shard.setAutoMatchmakingMinimumMembers(val || 1)"
              :min="1"
              :max="99"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.autoMatchmakingDelaySeconds.label')"
            :label-description="t('automation.gameflow.autoMatchmakingDelaySeconds.description')"
            :label-width="260"
          >
            <NInputNumber
              class="w-25!"
              :value="store.settings.autoMatchmakingDelaySeconds"
              @update:value="(value) => shard.setAutoMatchmakingDelaySeconds(value || 0)"
              placeholder="秒"
              :min="0"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.autoMatchmakingWaitForInvitees.label')"
            :label-description="t('automation.gameflow.autoMatchmakingWaitForInvitees.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoMatchmakingWaitForInvitees"
              @update:value="(val) => shard.setAutoMatchmakingWaitForInvitees(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.autoMatchmakingRematchStrategy.label')"
            :label-description="t('automation.gameflow.autoMatchmakingRematchStrategy.description')"
            :label-width="260"
          >
            <NRadioGroup
              class="max-w-full"
              :value="store.settings.autoMatchmakingRematchStrategy"
              @update:value="(s) => shard.setAutoMatchmakingRematchStrategy(s)"
              size="small"
            >
              <NFlex :size="8" class="justify-end">
                <NRadio value="never">{{
                  t('automation.gameflow.autoMatchmakingRematchStrategy.options.never')
                }}</NRadio>
                <NRadio value="fixed-duration">{{
                  t('automation.gameflow.autoMatchmakingRematchStrategy.options.fixed-duration')
                }}</NRadio>
                <NRadio value="estimated-duration">{{
                  t('automation.gameflow.autoMatchmakingRematchStrategy.options.estimated-duration')
                }}</NRadio>
              </NFlex>
            </NRadioGroup>
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.autoMatchmakingRematchFixedDuration.label')"
            :label-description="
              store.settings.autoMatchmakingRematchStrategy !== 'fixed-duration'
                ? t(
                    'automation.gameflow.autoMatchmakingRematchFixedDuration.description.no-fixed-duration'
                  )
                : t(
                    'automation.gameflow.autoMatchmakingRematchFixedDuration.description.fixed-duration'
                  )
            "
            :disabled="store.settings.autoMatchmakingRematchStrategy !== 'fixed-duration'"
            :label-width="260"
          >
            <NInputNumber
              :disabled="store.settings.autoMatchmakingRematchStrategy !== 'fixed-duration'"
              class="w-25!"
              :value="store.settings.autoMatchmakingRematchFixedDuration"
              @update:value="(value) => shard.setAutoMatchmakingRematchFixedDuration(value || 2)"
              :min="1"
              size="small"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('autoReconnect')"
          :title="t('automation.gameflow.sections.autoReconnect')">
          <SettingsRow
            data-sid="auto.reconnect"
            label="断线自动重连"
            :label-description="t('automation.gameflow.autoReconnectEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoReconnectEnabled"
              @update:value="(val) => shard.setAutoReconnectEnabled(val)"
              size="small"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('leader')"
          :title="t('automation.gameflow.sections.leader')">
          <SettingsRow
            data-sid="auto.leader"
            label="不当房主（自动转交）"
            :label-description="t('automation.gameflow.autoSkipLeaderEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoSkipLeaderEnabled"
              @update:value="(val) => shard.setAutoSkipLeaderEnabled(val)"
              size="small"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('invitations')"
          :title="t('automation.gameflow.sections.invitations')">
          <SettingsRow
            data-sid="auto.invitations"
            label="自动处理房间邀请"
            :label-description="t('automation.gameflow.autoHandleInvitationsEnabled.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.autoHandleInvitationsEnabled"
              @update:value="(val) => shard.setAutoHandleInvitationsEnabled(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.rejectInvitationWhenAway.label')"
            :label-description="t('automation.gameflow.rejectInvitationWhenAway.description')"
            :label-width="260"
          >
            <NSwitch
              :value="store.settings.rejectInvitationWhenAway"
              @update:value="(val) => shard.setRejectInvitationWhenAway(val)"
              size="small"
            />
          </SettingsRow>
          <SettingsRow
            :label="t('automation.gameflow.invitationHandlingStrategies.label')"
            :label-description="t('automation.gameflow.invitationHandlingStrategies.description')"
            :label-width="260"
            align="start"
          >
            <NFlex vertical align="flex-start" class="max-w-full">
              <table class="max-w-full table-auto border-separate border-spacing-0">
                <tbody>
                  <tr v-for="s of invitationStrategiesArray" :key="s.queueType">
                    <td
                      class="max-w-40 truncate py-1 pr-4 text-[13px] font-bold text-black/80 dark:text-white/90"
                    >
                      {{ queueTypes[s.queueType]?.label || s.queueType }}
                    </td>
                    <td class="py-1">
                      <NRadioGroup
                        :value="s.strategy"
                        @update:value="(val) => handleChangeInvitationStrategy(s.queueType, val)"
                        size="small"
                      >
                        <NFlex :size="8">
                          <NRadio value="accept">{{
                            t('automation.gameflow.invitationHandlingStrategies.options.accept')
                          }}</NRadio>
                          <NRadio value="decline">{{
                            t('automation.gameflow.invitationHandlingStrategies.options.decline')
                          }}</NRadio>
                          <NRadio value="ignore">{{
                            t('automation.gameflow.invitationHandlingStrategies.options.ignore')
                          }}</NRadio>
                        </NFlex>
                      </NRadioGroup>
                    </td>
                  </tr>
                </tbody>
              </table>
              <NPopselect
                :options="queueTypeOptions"
                multiple
                trigger="click"
                :value="invitationStrategiesPopselectArray"
                @update:value="handleChangeInvitationStrategies"
              >
                <NButton size="tiny" type="primary">{{
                  t('automation.gameflow.invitationHandlingStrategies.button')
                }}</NButton>
              </NPopselect>
            </NFlex>
          </SettingsRow>
        </SettingsSection>

        <SettingsSection v-if="show('aramTeamSide')">
          <template #header>
            <TooltipWithIcon>
              <span class="text-sm leading-5 font-bold text-black/80 dark:text-white/90">
                {{ t('automation.gameflow.sections.aramTeamSide') }}
              </span>
              <template #tooltip>
                <div class="max-w-90 text-xs leading-relaxed font-normal">
                  <img
                    :src="aramTeamSideMessageImage"
                    :alt="t('automation.gameflow.autoSendARAMTeamSideEnabled.tooltipImageAlt')"
                    class="mb-2 aspect-[1680/935] w-90 max-w-full rounded border border-black/10 object-cover dark:border-white/10"
                  />
                  <div>{{ t('automation.gameflow.autoSendARAMTeamSideEnabled.tooltipBody') }}</div>
                </div>
              </template>
            </TooltipWithIcon>
          </template>
          <SettingsRow
            data-sid="aram.teamSide"
            label="告知队友红蓝方"
            :label-description="t('automation.gameflow.autoSendARAMTeamSideEnabled.description')"
            :label-width="260"
          >
            <div class="flex flex-col items-end gap-2">
              <NSwitch
                :value="store.settings.autoSendARAMTeamSideEnabled"
                @update:value="(val) => shard.setAutoSendARAMTeamSideEnabled(val)"
                size="small"
              />
              <NCheckbox
                size="small"
                class="text-[13px]"
                :disabled="!store.settings.autoSendARAMTeamSideEnabled"
                :checked="store.settings.autoSendARAMTeamSideVisibleToTeam"
                @update:checked="(val) => shard.setAutoSendARAMTeamSideVisibleToTeam(val)"
              >
                {{ t('automation.gameflow.autoSendARAMTeamSideVisibleToTeam.checkboxLabel') }}
              </NCheckbox>
            </div>
          </SettingsRow>
        </SettingsSection>
  </div>
</template>

<script setup lang="ts">
import SettingsRow from '@renderer-shared/components/SettingsRow.vue'
import SettingsSection from '@renderer-shared/components/SettingsSection.vue'
import TooltipWithIcon from '@renderer-shared/components/TooltipWithIcon.vue'
import aramTeamSideMessageImage from '@renderer-shared/assets/automation/aram-team-side-message.webp'
import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { TranslationComponent, useTranslation } from 'i18next-vue'
import { tftAcceptSoundEnabled } from '@main-window/composables/haru-prefs'
import { useTftClientStatus } from '@main-window/composables/useTftClientStatus'
import {
  NButton,
  NCheckbox,
  NFlex,
  NInputNumber,
  NPopselect,
  NRadio,
  NRadioGroup,
  NSwitch
} from 'naive-ui'
import { computed } from 'vue'

const props = defineProps<{
  /** 只显示这几组：readyCheck / autoHonor / playAgain / autoMatchmaking / autoReconnect / leader / invitations / aramTeamSide */
  sections?: string[]
}>()
const show = (key: string) => !props.sections || props.sections.includes(key)

const store = useAutoGameflowStore()
const shard = useInstance(AutoGameflowRenderer)

// 1.6.43：画面点击兜底不可用（原生模块太旧 / 非 Windows）时在开关下说明
const { status: tftStatus } = useTftClientStatus()
const tftScreenFallbackUnavailable = computed(() => tftStatus.value?.screenFallbackUnavailable ?? null)

const invitationStrategiesPopselectArray = computed(() => {
  return Object.keys(store.settings.invitationHandlingStrategies)
})

const handleChangeInvitationStrategies = (value: string[]) => {
  const newStrategies: Record<string, string> = {}

  for (const strategy of value) {
    if (store.settings.invitationHandlingStrategies[strategy]) {
      newStrategies[strategy] = store.settings.invitationHandlingStrategies[strategy]
    } else {
      newStrategies[strategy] = 'ignore'
    }
  }

  shard.setInvitationHandlingStrategies(newStrategies)
}

const { t } = useTranslation()

const queueTypes = computed(() => {
  return {
    '<DEFAULT>': {
      label: t('automation.gameflow.invitationHandlingStrategies.queueTypes.default'),
      order: 0
    },
    RANKED_SOLO_5x5: {
      label: t('queueTypes.RANKED_SOLO_5x5', { ns: 'common' }),
      order: 100
    },
    RANKED_FLEX_SR: {
      label: t('queueTypes.RANKED_FLEX_SR', { ns: 'common' }),
      order: 110
    },
    NORMAL: {
      label: t('queueTypes.NORMAL', { ns: 'common' }),
      order: 200
    },
    ARAM_UNRANKED_5x5: {
      label: t('queueTypes.ARAM_UNRANKED_5x5', { ns: 'common' }),
      order: 300
    },
    KIWI: {
      label: t('queueTypes.KIWI', { ns: 'common' }),
      order: 310
    },
    CHERRY: {
      label: t('queueTypes.CHERRY', { ns: 'common' }),
      order: 400
    },
    URF: {
      label: t('queueTypes.URF', { ns: 'common' }),
      order: 500
    },
    NORMAL_TFT: {
      label: t('queueTypes.NORMAL_TFT', { ns: 'common' }),
      order: 600
    },
    RANKED_TFT: {
      label: t('queueTypes.RANKED_TFT', { ns: 'common' }),
      order: 610
    },
    RANKED_TFT_TURBO: {
      label: t('queueTypes.RANKED_TFT_TURBO', { ns: 'common' }),
      order: 620
    },
    RANKED_TFT_DOUBLE_UP: {
      label: t('queueTypes.RANKED_TFT_DOUBLE_UP', { ns: 'common' }),
      order: 630
    }
  }
})

const invitationStrategiesArray = computed(() => {
  return Object.entries(store.settings.invitationHandlingStrategies)
    .map(([queueType, strategy]) => {
      return {
        queueType,
        strategy
      }
    })
    .toSorted((a, b) => {
      const aQueueTypeOrder = queueTypes[a.queueType] ? queueTypes[a.queueType].order : 0
      const bQueueTypeOrder = queueTypes[b.queueType] ? queueTypes[b.queueType].order : 0

      return aQueueTypeOrder - bQueueTypeOrder
    })
})

const queueTypeOptions = computed(() => {
  return Object.keys(queueTypes.value)
    .map((key) => {
      return {
        value: key,
        label: queueTypes.value[key].label
      }
    })
    .toSorted((a, b) => {
      return queueTypes.value[a.value].order - queueTypes.value[b.value].order
    })
})

const handleChangeInvitationStrategy = (queueType: string, strategy: string) => {
  const newObj = { ...store.settings.invitationHandlingStrategies }
  newObj[queueType] = strategy
  shard.setInvitationHandlingStrategies(newObj)
}
</script>
