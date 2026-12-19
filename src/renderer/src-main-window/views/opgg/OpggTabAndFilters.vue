<template>
  <div>
    <!-- buttons + tabs -->
    <div class="mb-1 flex items-center gap-1">
      <a href="https://op.gg" :title="t('opgg.filters.toOpgg')" target="_blank">
        <OpggIcon class="block size-8 text-blue-500 dark:text-white" />
      </a>

      <!-- refresh -->
      <NButton
        secondary
        class="size-8!"
        :title="t('opgg.filters.refresh')"
        :loading="isLoading"
        @click="() => refresh()"
      >
        <template #icon>
          <NIcon><RefreshSharp /></NIcon>
        </template>
      </NButton>


      <NTabs class="tabs max-w-90" :value="currentTab" type="segment" size="small" @update:value="setTab">
        <NTab name="champions" :tab="t('opgg.filters.champions')" />
        <NTab :title="t('opgg.filters.champion')" name="champion" :disabled="!championId">
          <div v-if="championId" class="flex items-center gap-2">
            <ChampionIcon round class="size-5" :champion-id="championId" />
            <span>{{ lcs.gameData.championName(championId) }}</span>
          </div>
          <div v-else>{{ t('opgg.filters.empty') }}</div>
        </NTab>
      </NTabs>
    </div>

    <!-- filters：只影响 OP.GG 的数据；英雄出装页用国服来源时收起（1.6.35） -->
    <div
      v-if="currentTab === 'champions' || preferredBuildSource === 'opgg'"
      class="flex flex-wrap items-center gap-1"
    >
      <span class="self-center px-1 text-xs opacity-70" title="只看海克斯大乱斗 / 极地大乱斗">大乱斗</span>
      <NSelect
        size="small"
        :placeholder="t('opgg.filters.region')"
        :options="regionOptions"
        :value="region"
        @update:value="changeRegion"
        :render-label="renderLabel"
        class="w-36!"
        :consistent-menu-width="false"
        :disabled="isLoading"
      />
      <NSelect
        size="small"
        :placeholder="t('opgg.filters.rankTier')"
        :options="tierOptions"
        :value="tier"
        @update:value="changeTier"
        :render-label="renderLabel"
        class="w-36!"
        :consistent-menu-width="false"
        :disabled="isLoading"
      />
      <NSelect
        size="small"
        :placeholder="t('opgg.filters.version')"
        :value="version"
        :options="versionOptions"
        @update:value="changeVersion"
        :render-label="renderLabel"
        class="w-24!"
        :consistent-menu-width="false"
        :disabled="isLoading"
      />
      <!-- 1.6.49：搜索框跟筛选同一行，不再整行铺满 -->
      <NInput
        v-if="currentTab === 'champions'"
        v-model:value="championFilterText"
        :placeholder="t('opgg.championTable.searchPlaceholder')"
        size="small"
        class="ml-auto w-52! text-xs"
        clearable
      />
    </div>
  </div>
</template>

<script setup lang="tsx">
import {
  useRegionOptions,
  useTierOptions
} from '@main-window/views/opgg/utils/options'
import OpggIcon from '@renderer-shared/assets/icon/OpggIcon.vue'
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { RefreshSharp } from '@vicons/ionicons5'
import { useTranslation } from 'i18next-vue'
import { NButton, NIcon, NInput, NSelect, NTab, NTabs, SelectRenderLabel } from 'naive-ui'
import { computed } from 'vue'

import { championFilterText } from './champion-filter'
import { useOpgg } from './context'

const { t } = useTranslation()
const lcs = useLeagueClientStore()

const {
  currentTab,
  versions,
  version,
  tier,
  region,
  isLoading,
  championId,
  changeRegion,
  changeTier,
  changeVersion,
  refresh,
  setTab,
  preferredBuildSource
} = useOpgg()

const { regionOptions } = useRegionOptions()
const { tierOptions } = useTierOptions()

const versionOptions = computed(() =>
  versions.value.map((version) => ({ label: version, value: version }))
)

const renderLabel: SelectRenderLabel = (option) => {
  return <span class="text-xs">{option.label as string}</span>
}
</script>
