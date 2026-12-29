<template>
  <div class="relative box-border flex h-full flex-col items-center justify-center p-3">
    <div class="flex flex-1 flex-col items-center justify-center">
      <!-- 1.6.85：中间是本城邦的核心（和指挥台同一套），匹配中光环慢转、待接受时点亮 -->
      <div
        class="core"
        :class="{
          spin: lcs.gameflow.phase === 'Matchmaking',
          ready: lcs.gameflow.phase === 'ReadyCheck'
        }"
      >
        <img v-if="layers?.core.base" class="core__l" :src="layers.core.base" alt="" />
        <img v-if="layers?.core.ring" class="core__l core__ring" :src="layers.core.ring" alt="" />
        <img
          v-if="layers"
          class="core__l"
          :src="lcs.gameflow.phase === 'ReadyCheck' ? layers.core.ready : layers.core.emblem"
          alt=""
        />
        <LcuImage
          v-else-if="lcs.gameflow.session?.map?.assets?.['game-select-icon-hover']"
          class="core__map"
          :src="lcs.gameflow.session?.map?.assets?.['game-select-icon-hover']"
        />
      </div>

      <template v-if="lcs.gameflow.phase === 'ReadyCheck'">
        <template v-if="agfs.willAcceptAt > 0">
          <span class="lg-t">{{
            t('auxWindow.lounge.panel.autoAccept.acceptIn', { seconds: willAcceptIn.toFixed(1) })
          }}</span>
          <RgButton kind="primary" @click="() => handleCancelAutoAccept()">{{
            t('auxWindow.lounge.panel.autoAccept.cancelButton')
          }}</RgButton>
        </template>
        <template v-else-if="lcs.matchmaking.readyCheck?.playerResponse === 'Accepted'">
          <span class="lg-t">{{ t('auxWindow.lounge.panel.autoAccept.accepted') }}</span>
          <span class="lg-s">{{ t('auxWindow.lounge.panel.autoAccept.subtitle1') }}</span>
          <RgButton kind="warn" @click="() => handleDecline()">{{
            t('auxWindow.lounge.panel.autoAccept.declineButton')
          }}</RgButton>
        </template>

        <template v-else-if="lcs.matchmaking.readyCheck?.playerResponse === 'Declined'">
          <span class="lg-t">{{ t('auxWindow.lounge.panel.autoAccept.declined') }}</span>
          <span class="lg-s">{{ t('auxWindow.lounge.panel.autoAccept.subtitle2') }}</span>
          <RgButton kind="primary" @click="() => handleAccept()">{{
            t('auxWindow.lounge.panel.autoAccept.acceptButton')
          }}</RgButton>
        </template>
        <template v-else>
          <span class="lg-t">{{ t('auxWindow.lounge.panel.autoAccept.pending') }}</span>
          <div class="flex gap-1">
            <RgButton kind="primary" @click="() => handleAccept()">{{
              t('auxWindow.lounge.panel.autoAccept.acceptButton')
            }}</RgButton>
            <RgButton kind="warn" @click="() => handleDecline()">{{
              t('auxWindow.lounge.panel.autoAccept.declineButton')
            }}</RgButton>
          </div>
        </template>
      </template>

      <template v-else-if="lcs.gameflow.phase === 'Matchmaking'">
        <span class="lg-t">{{ t('auxWindow.lounge.panel.matchmaking.searching') }}</span>
        <span class="lg-s" v-if="lcs.matchmaking.search">{{
          formatMatchmakingSearchText(lcs.matchmaking.search)
        }}</span>
        <RgButton :loading="isCancelingSearching" kind="warn" @click="() => handleCancelSearching()"
          ><template v-if="agfs.settings.autoMatchmakingEnabled">{{
            t('auxWindow.lounge.panel.matchmaking.stopAndDisable')
          }}</template
          ><template v-else>{{ t('auxWindow.lounge.panel.matchmaking.stop') }}</template></RgButton
        >
      </template>
      <template v-else-if="agfs.willSearchMatch">
        <span class="lg-t">
          {{
            t('auxWindow.lounge.panel.matchmaking.searchIn', {
              seconds: willSearchMatchIn.toFixed(1)
            })
          }}
        </span>
        <RgButton kind="primary" @click="() => handleCancelAutoSearchMatch()">{{
          t('auxWindow.lounge.panel.matchmaking.cancel')
        }}</RgButton>
      </template>

      <template v-else>
        <span
          class="lg-t"
          :title="`${lcs.gameflow.session?.gameData.queue.name || t('auxWindow.lounge.panel.gameMode')} · ${lcs.gameflow.session?.map.name || t('auxWindow.lounge.panel.map')}`"
          >{{ formatMapModeText() }}</span
        >
        <template v-if="agfs.settings.autoMatchmakingEnabled">
          <span class="lg-s" v-if="penaltyTime">{{
            t('auxWindow.lounge.panel.matchmaking.waitingForPenalty', {
              seconds: penaltyTime.toFixed()
            })
          }}</span>
          <span class="lg-s" v-else-if="agfs.activityStartStatus === 'insufficient-members'">
            {{
              t('auxWindow.lounge.panel.matchmaking.waitingForMembers', {
                count: agfs.settings.autoMatchmakingMinimumMembers
              })
            }}
          </span>
          <span class="lg-s" v-else-if="agfs.activityStartStatus === 'waiting-for-invitees'">{{
            t('auxWindow.lounge.panel.matchmaking.waitingForInvitees')
          }}</span>
        </template>
      </template>
    </div>

    <div class="w-full">
      <LoungeOperations />
    </div>
  </div>
</template>

<script setup lang="ts">
import LoungeOperations from '@aux-window/components/LoungeOperations.vue'
import RgButton from '@aux-window/components/RgButton.vue'
import { useAuxRegion } from '@aux-window/composables/region-skin'
import LcuImage from '@renderer-shared/components/LcuImage.vue'
import { useComponentName } from '@renderer-shared/composables/useComponentName'
import { useInstance } from '@renderer-shared/shards'
import { AutoGameflowRenderer } from '@renderer-shared/shards/auto-gameflow'
import { useAutoGameflowStore } from '@renderer-shared/shards/auto-gameflow/store'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import { GetSearch } from '@shared/types/league-client/matchmaking'
import { useIntervalFn } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { computed, ref, watch } from 'vue'

const { t } = useTranslation()
const componentName = useComponentName()

const { layers } = useAuxRegion()
const agfs = useAutoGameflowStore()
const lcs = useLeagueClientStore()

const agf = useInstance(AutoGameflowRenderer)
const lc = useInstance(LeagueClientRenderer)
const logger = useInstance(LoggerRenderer)

const willAcceptIn = ref(0)
const { pause: pauseAC, resume: resumeAC } = useIntervalFn(
  () => {
    const s = (agfs.willAcceptAt - Date.now()) / 1e3
    willAcceptIn.value = Math.abs(Math.max(s, 0))
  },
  100,
  { immediate: false, immediateCallback: true }
)

const willSearchMatchIn = ref(0)
const { pause: pauseAS, resume: resumeAS } = useIntervalFn(
  () => {
    const s = (agfs.willSearchMatchAt - Date.now()) / 1e3
    willSearchMatchIn.value = Math.abs(Math.max(s, 0))
  },
  100,
  { immediate: false, immediateCallback: true }
)

const handleAccept = async () => {
  try {
    await lc.api.matchmaking.accept()
  } catch (error) {
    logger.warn(componentName, 'Failed to accept ready check', error)
  }
}

const handleDecline = async () => {
  try {
    await lc.api.matchmaking.decline()
  } catch (error) {
    logger.warn(componentName, 'Failed to decline ready check', error)
  }
}

const handleCancelAutoAccept = () => agf.cancelAutoAccept()

const handleCancelAutoSearchMatch = async () => {
  await agf.setAutoMatchmakingEnabled(false)
  agf.cancelAutoMatchmaking()
}

const isCancelingSearching = ref(false)
const handleCancelSearching = async () => {
  if (isCancelingSearching.value) {
    return
  }

  try {
    isCancelingSearching.value = true
    await lc.api.lobby.deleteSearchMatch()
  } catch (error) {
    logger.warn(componentName, 'Failed to cancel matchmaking search', error)
    return
  } finally {
    isCancelingSearching.value = false
  }

  agf.setAutoMatchmakingEnabled(false)
}

const penaltyTime = computed(() => {
  if (!lcs.matchmaking.search) {
    return null
  }

  const errors = lcs.matchmaking.search.errors

  if (!errors.length) {
    return null
  }

  const maxPenaltyTime = errors.reduce(
    (prev, cur) => Math.max(cur.penaltyTimeRemaining, prev),
    -Infinity
  )

  return maxPenaltyTime
})

watch(
  () => agfs.willAcceptAt,
  (at) => {
    if (at > 0) {
      resumeAC()
    } else {
      pauseAC()
    }
  },
  { immediate: true }
)

watch(
  () => agfs.willSearchMatch,
  (ok) => {
    if (ok) {
      resumeAS()
    } else {
      pauseAS()
    }
  },
  { immediate: true }
)

const formatMapModeText = () => {
  const gameModeName =
    lcs.gameflow.session?.gameData.queue.name || t('auxWindow.lounge.panel.gameMode')
  const mapName = lcs.gameflow.session?.map.name || t('auxWindow.lounge.panel.map')

  if (gameModeName === mapName) {
    return gameModeName
  }

  return `${gameModeName} · ${mapName}`
}

const formatNumber = (num: number, precision = 1) => {
  let formatted = num.toFixed(precision)
  formatted = formatted.replace(/(\.\d*?)0+$/, '$1')
  return formatted.replace(/\.$/, '')
}

const formatMatchmakingSearchText = (search: GetSearch) => {
  if (search.lowPriorityData && search.lowPriorityData.penaltyTime) {
    return `${t('auxWindow.lounge.panel.wait')} ${formatNumber(search.lowPriorityData.penaltyTimeRemaining)} s (${formatNumber(search.lowPriorityData.penaltyTime)} s) `
  }

  if (agfs.settings.autoMatchmakingRematchStrategy === 'fixed-duration') {
    return `${search.timeInQueue.toFixed(1)} s (${t('auxWindow.lounge.panel.atMost')} ${agfs.settings.autoMatchmakingRematchFixedDuration.toFixed()} s) / ${search.estimatedQueueTime.toFixed(1)} s`
  }

  return `${search.timeInQueue.toFixed(1)} s / ${search.estimatedQueueTime.toFixed(1)} s`
}
</script>

<style scoped>
.core {
  position: relative;
  width: 132px;
  height: 132px;
  margin-bottom: 14px;
  filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.6));
}
.core__l {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.core__map {
  position: absolute;
  inset: 34px;
  width: 64px;
  height: 64px;
}
.core.spin .core__ring {
  animation: ring 12s linear infinite;
}
.core.ready {
  filter: drop-shadow(0 0 16px var(--rg-accent)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.6));
}
@keyframes ring {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .core.spin .core__ring {
    animation: none;
  }
}
.lg-t {
  display: block;
  max-width: 280px;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'Noto Serif CJK SC', SimSun, serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #fbf3e4;
  text-shadow: 0 1px 4px #000;
}
.lg-s {
  display: block;
  max-width: 280px;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--rg-accent2);
  text-shadow: 0 1px 3px #000;
}
</style>
