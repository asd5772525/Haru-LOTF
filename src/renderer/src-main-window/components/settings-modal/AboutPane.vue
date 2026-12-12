<template>
  <div class="box-border flex h-full flex-col px-4 pt-4 pb-2">
    <NScrollbar class="min-h-0 flex-1">
      <div class="flex flex-col gap-5 pb-4">
        <section class="flex flex-col items-center pt-4 text-center">
          <div class="flex w-full justify-center">
            <img
              class="size-32 rounded-3xl drop-shadow-sm"
              src="@renderer-shared/assets/icon/haru-lotf.png"
              alt="logo"
            />
          </div>
          <div class="mt-3 text-base font-bold">{{ t('appName', { ns: 'common' }) }}</div>
          <div class="mt-1 max-w-xl text-[13px] leading-6 text-black/60 dark:text-white/60">
            {{ t('settings.about.descriptionBefore', { version: as.version }) }}
          </div>
        </section>

        <section class="grid grid-cols-2 gap-2">
          <div class="min-h-16 p-2 text-center">
            <NStatistic :label="t('settings.about.stats.version')">{{ as.version }}</NStatistic>
          </div>
          <div class="min-h-16 p-2 text-center">
            <NStatistic :label="t('settings.about.stats.license')" value="MIT" />
          </div>
        </section>
      </div>
    </NScrollbar>
    <div class="mt-2 text-xs text-black/55 dark:text-white/55">
      {{ t('settings.about.copyright') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAppCommonStore } from '@renderer-shared/shards/app-common/store'
import { useTranslation } from 'i18next-vue'
import { NScrollbar, NStatistic } from 'naive-ui'

const { t } = useTranslation()

const as = useAppCommonStore()
</script>
