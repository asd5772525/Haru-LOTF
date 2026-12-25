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
        <NTab name="champions" tab="英雄榜" />
        <NTab :title="t('opgg.filters.champion')" name="champion" :disabled="!championId">
          <div v-if="championId" class="flex items-center gap-2">
            <ChampionIcon round class="size-5" :champion-id="championId" />
            <span>{{ lcs.gameData.championName(championId) }}</span>
          </div>
          <div v-else class="opacity-60">点英雄看出装</div>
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
      <!-- 1.6.60：英雄榜：国服（掌盟）/ 全球（OP.GG）、定位筛选、只看已拥有 -->
      <template v-if="currentTab === 'champions'">
        <NRadioGroup
          size="small"
          :value="board.preferredSource.value"
          @update:value="(v: BoardSource) => (board.preferredSource.value = v)"
        >
          <NRadioButton
            value="tencent"
            :disabled="!board.heroRank.value"
            :title="board.heroRank.value ? '掌盟国服海克斯大乱斗版本榜' : '国服数据还没取到'"
          >
            国服
          </NRadioButton>
          <NRadioButton value="opgg" title="OP.GG 全球（大区 / 段位 / 版本筛选只影响这一份）">全球</NRadioButton>
        </NRadioGroup>
        <NSelect
          size="small"
          placeholder="全部定位"
          clearable
          :options="classOptions"
          :value="board.classFilter.value"
          @update:value="(v: ClassTagKey | null) => (board.classFilter.value = v)"
          :render-label="renderLabel"
          class="w-26!"
          :consistent-menu-width="false"
        />
        <NCheckbox
          size="small"
          :checked="board.ownedOnly.value"
          :disabled="!board.owned.value"
          :title="board.owned.value ? '没有的英雄不显示（含周免 / 租用）' : '连上客户端后可用'"
          @update:checked="(v: boolean) => (board.ownedOnly.value = v)"
        >
          <span class="text-xs">只看已拥有</span>
        </NCheckbox>
      </template>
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
import { type BoardSource, CLASS_TAGS, type ClassTagKey } from '@shared/haru/aram-hero-board'
import { RefreshSharp } from '@vicons/ionicons5'
import { useTranslation } from 'i18next-vue'
import {
  NButton,
  NCheckbox,
  NIcon,
  NInput,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NTab,
  NTabs,
  SelectRenderLabel
} from 'naive-ui'
import { computed } from 'vue'

import { championFilterText } from './champion-filter'
import { useOpgg } from './context'
import { useAramBoard } from './use-aram-board'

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

const board = useAramBoard()
const classOptions = CLASS_TAGS.map((c) => ({ label: c.label, value: c.key }))

const { regionOptions } = useRegionOptions()
const { tierOptions } = useTierOptions()

const versionOptions = computed(() =>
  versions.value.map((version) => ({ label: version, value: version }))
)

const renderLabel: SelectRenderLabel = (option) => {
  return <span class="text-xs">{option.label as string}</span>
}
</script>
