<template>
  <NCard size="small" v-if="combinedChampions && gameMode">
    <!-- 1.6.65 选人 HUD：替补席有明显更强的英雄时给一条建议，点一下就换 -->
    <button
      v-if="swapHint"
      class="hud-hint"
      :disabled="!isChampionSwappable(swapHint.championId) || isSwappingOrPicking"
      @click="handleBenchSwapOrPick(swapHint.championId)"
    >
      <ChampionIcon class="hud-hint__icon" :champion-id="swapHint.championId" />
      <span class="hud-hint__text">
        <b>建议换：{{ lcs.gameData.champions[swapHint.championId]?.name ?? '' }}</b>
        <small
          >国服第 {{ swapHint.rank }} · 胜率 {{ (swapHint.winRate * 100).toFixed(1) }}%{{
            swapHint.currentRank ? ` · 你手上第 ${swapHint.currentRank}` : ''
          }}</small
        >
      </span>
      <span class="hud-hint__go">换</span>
    </button>
    <div class="flex items-center justify-center">
      <div class="flex flex-col items-center gap-1">
        <NTooltip
          raw
          :show-arrow="false"
          :duration="100"
          :delay="300"
          :keep-alive-on-hover="false"
          :disabled="!hasTooltip(lcs.champSelect.currentChampion || -1)"
        >
          <template #trigger>
            <div
              class="mi mi--cur"
              :class="heroInfo(lcs.champSelect.currentChampion || -1)?.verdict"
            >
              <ChampionIcon
                class="mi__img size-9 cursor-default rounded-full"
                :champion-id="lcs.champSelect.currentChampion || -1"
              />
              <span
                v-if="patchDot(lcs.champSelect.currentChampion || -1)"
                class="mi__pd"
                :class="patchDot(lcs.champSelect.currentChampion || -1)"
              />
              <img
                v-if="heroInfo(lcs.champSelect.currentChampion || -1)?.label"
                class="mi__tab"
                :src="verdictBadge(heroInfo(lcs.champSelect.currentChampion || -1)!.verdict)"
                :alt="heroInfo(lcs.champSelect.currentChampion || -1)!.label"
                draggable="false"
              />
            </div>
          </template>
          <div class="rounded-sm bg-neutral-100 px-2 py-1 dark:bg-neutral-900">
            <div
              v-if="heroInfo(lcs.champSelect.currentChampion || -1)"
              class="mb-0.5 text-[11px] text-neutral-900 dark:text-neutral-100"
            >
              {{ heroInfo(lcs.champSelect.currentChampion || -1)!.text }}
            </div>
            <div
              class="flex text-[11px] text-neutral-900/60 dark:text-neutral-100/60"
              v-for="b of championAdjustment(lcs.champSelect.currentChampion || -1)
                ?.sortedAdjustments"
              :key="b.type"
            >
              <span class="flex-1">{{ b.name }}</span>
              <span
                class="min-w-9 text-right whitespace-nowrap"
                :class="getBalanceValueClass(b.effect)"
                >{{ b.formattedValue }}</span
              >
            </div>
            <div
              v-if="hasChampionAdjustment(lcs.champSelect.currentChampion || -1)"
              class="mt-1 text-[10px] text-neutral-700 dark:text-neutral-300"
            >
              平衡调整 · OP.GG
            </div>
          </div>
        </NTooltip>

        <!-- 新版大乱斗将不再有 Reroll 机制 -->
        <div class="flex gap-1">
          <NButton
            v-if="shouldShowRerollButton"
            @click="() => handleReroll()"
            :disabled="rerollsRemaining === 0 || isRerolling"
            size="tiny"
            :title="
              t('auxWindow.championBench.reroll', {
                count: rerollsRemaining
              })
            "
            secondary
            type="primary"
          >
            <template #icon>
              <NIcon><RefreshOutlineIcon /></NIcon>
            </template>
          </NButton>
          <NButton
            v-if="shouldShowRerollButton"
            :disabled="rerollsRemaining === 0 || isRerolling"
            @click="() => handleReroll(true)"
            :title="
              t('auxWindow.championBench.charity', {
                count: rerollsRemaining
              })
            "
            secondary
            size="tiny"
          >
            <template #icon>
              <NIcon><ShareIcon /></NIcon>
            </template>
          </NButton>
        </div>
      </div>

      <NDivider vertical />

      <div class="grid grid-cols-5 gap-x-1 gap-y-[9px]">
        <NTooltip
          raw
          :show-arrow="false"
          :duration="100"
          :delay="300"
          v-for="c of combinedChampions"
          :key="c.championId"
          :keep-alive-on-hover="false"
          :disabled="!hasTooltip(c.championId)"
        >
          <template #trigger>
            <div
              class="mi"
              :class="[
                heroInfo(c.championId)?.verdict,
                { off: !isChampionSwappable(c.championId) || !canUseBench }
              ]"
            >
              <ChampionIcon
                class="mi__img size-8 cursor-pointer rounded-sm"
                :champion-id="c.championId"
                @click="() => handleBenchSwapOrPick(c.championId)"
                @click.right="handleBenchSwapOrPick(c.championId, false)"
              />
              <span v-if="patchDot(c.championId)" class="mi__pd" :class="patchDot(c.championId)" />
              <img
                v-if="heroInfo(c.championId)?.label"
                class="mi__tab"
                :src="verdictBadge(heroInfo(c.championId)!.verdict)"
                :alt="heroInfo(c.championId)!.label"
                draggable="false"
              />
            </div>
          </template>
          <div class="rounded-sm bg-neutral-100 px-2 py-1 dark:bg-neutral-900">
            <div
              v-if="heroInfo(c.championId)"
              class="mb-0.5 text-[11px] text-neutral-900 dark:text-neutral-100"
            >
              {{ heroInfo(c.championId)!.text }}
            </div>
            <div
              class="flex text-[11px] text-neutral-900/60 dark:text-neutral-100/60"
              v-for="b of championAdjustment(c.championId)?.sortedAdjustments"
              :key="b.type"
            >
              <span class="flex-1">{{ b.name }}</span>
              <span
                class="min-w-9 text-right whitespace-nowrap"
                :class="getBalanceValueClass(b.effect)"
                >{{ b.formattedValue }}</span
              >
            </div>
            <div
              v-if="hasChampionAdjustment(c.championId)"
              class="mt-1 text-[10px] text-neutral-700 dark:text-neutral-300"
            >
              平衡调整 · OP.GG
            </div>
          </div>
        </NTooltip>
        <div
          v-for="_i of Math.max(10 - combinedChampions.length, 0)"
          class="size-8 rounded-sm border border-black/10 dark:border-white/10"
        />
      </div>
    </div>
  </NCard>
</template>

<script setup lang="ts">
import badgeCaution from '@renderer-shared/assets/badges/caution-sm.webp'
import badgeRecommend from '@renderer-shared/assets/badges/recommend-sm.webp'
// 1.6.81：荐 / 慎 换成美术包图形角标（文字在 alt 和悬停提示里）
const verdictBadge = (v: string | null | undefined) =>
  v === 'recommended' ? badgeRecommend : badgeCaution
import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import { useComponentName } from '@renderer-shared/composables/useComponentName'
import { useInstance } from '@renderer-shared/shards'
import { useExtraAssetsStore } from '@renderer-shared/shards/extra-assets/store'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { LoggerRenderer } from '@renderer-shared/shards/logger'
import {
  getOpggAramBalanceAdjustments,
  getOpggAramBalanceOverallEffect,
  type OpggAramBalanceAdjustment
} from '@shared/data-adapter/opgg-aram-balance'
import { RefreshOutline as RefreshOutlineIcon, Share as ShareIcon } from '@vicons/ionicons5'
import { useTranslation } from 'i18next-vue'
import { NButton, NCard, NDivider, NIcon, NTooltip, useMessage } from 'naive-ui'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import {
  type AramHeroRank,
  aramHeroVerdict,
  benchSwapSuggestion
} from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { computed, ref, watch } from 'vue'

const { t } = useTranslation()
const componentName = useComponentName()

const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const logger = useInstance(LoggerRenderer)
const extraAssets = useExtraAssetsStore()

const gameMode = computed(() => {
  if (!lcs.gameflow.session) {
    return null
  }

  return lcs.gameflow.session.gameData.queue.gameMode
})

const balanceTypes = computed(() => {
  return {
    'damage-dealt': {
      name: t('auxWindow.championBench.balanceTypes.damage-dealt')
    },
    'damage-taken': {
      name: t('auxWindow.championBench.balanceTypes.damage-taken')
    },
    'attack-speed': {
      name: t('auxWindow.championBench.balanceTypes.attack-speed')
    },
    'ability-haste': {
      name: t('auxWindow.championBench.balanceTypes.ability-haste')
    },
    healing: {
      name: t('auxWindow.championBench.balanceTypes.healing')
    },
    tenacity: {
      name: t('auxWindow.championBench.balanceTypes.tenacity')
    },
    shielding: {
      name: t('auxWindow.championBench.balanceTypes.shielding')
    },
    'energy-regen': {
      name: t('auxWindow.championBench.balanceTypes.energy-regen')
    },
    'area-of-effect-damage': {
      name: t('auxWindow.championBench.balanceTypes.area-of-effect-damage')
    }
  }
})

const formatValue = (item: OpggAramBalanceAdjustment) => {
  if (item.display === 'percentage') {
    return `${item.value.toFixed()}%`
  }

  return `${item.value > 0 ? '+' : ''}${item.value}`
}

const championAdjustment = (championId: number) => {
  if (gameMode.value !== 'ARAM') {
    return null
  }

  const balance = extraAssets.opggAramBalanceMap[championId]

  if (!balance) {
    return null
  }

  const adjustments = getOpggAramBalanceAdjustments(balance)

  if (!adjustments.length) {
    return null
  }

  return {
    overallEffect: getOpggAramBalanceOverallEffect(adjustments),
    sortedAdjustments: adjustments.map((item) => ({
      ...item,
      name: balanceTypes.value[item.type].name,
      formattedValue: formatValue(item)
    }))
  }
}

const hasChampionAdjustment = (championId: number) => championAdjustment(championId) !== null

// 海克斯大乱斗：按掌盟国服英雄排行标注推荐 / 不推荐
const ipc = useInstance(AkariIpcRenderer)
const aramHeroRank = ref<AramHeroRank | null>(null)

watch(
  gameMode,
  async (mode) => {
    if (mode !== 'KIWI' || aramHeroRank.value) {
      return
    }
    aramHeroRank.value = await ipc
      .call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
      .catch(() => null)
  },
  { immediate: true }
)

const aramHeroMap = computed(() => {
  const map = new Map<number, { rank: number; winRate: number }>()
  for (const h of aramHeroRank.value?.heroes ?? []) {
    map.set(h.championId, h)
  }
  return map
})

const heroInfo = (championId: number) => {
  if (gameMode.value !== 'KIWI') {
    return null
  }
  const h = aramHeroMap.value.get(championId)
  if (!h) {
    return null
  }
  const total = aramHeroMap.value.size
  const verdict = aramHeroVerdict(h.rank, total)
  return {
    verdict,
    label: verdict === 'recommended' ? '荐' : verdict === 'avoid' ? '慎' : '',
    text: `海斗第 ${h.rank}/${total} · 胜率 ${(h.winRate * 100).toFixed(1)}%`
  }
}

// 1.6.65 选人 HUD：只在能换的时候（替补席可用）算建议
const swapHint = computed(() => {
  if (gameMode.value !== 'KIWI' || !canUseBench.value) return null
  const ids = (combinedChampions.value ?? []).map((c) => c.championId)
  return benchSwapSuggestion(lcs.champSelect.currentChampion, ids, aramHeroMap.value)
})

const hasTooltip = (championId: number) =>
  hasChampionAdjustment(championId) || heroInfo(championId) !== null

// lcux 中按照如下逻辑隐藏 bench. 在隐藏 bench 的时候, 通常也不能继续进行选择
const canUseBench = computed(() => {
  if (!lcs.champSelect.session) {
    return false
  }

  if (!lcs.champSelect.session.benchEnabled) {
    return false
  }

  const isInFinalizationPhase = lcs.champSelect.session.timer.phase === 'FINALIZATION'
  const isInBanPickPhase = lcs.champSelect.session.timer.phase === 'BAN_PICK'

  if (lcs.champSelect.session.allowSubsetChampionPicks) {
    return isInFinalizationPhase || isInBanPickPhase
  }

  return isInFinalizationPhase
})

// when in ban pick phase, the bench champions are the subset champions
const combinedChampions = computed(() => {
  if (!lcs.champSelect.session?.benchEnabled) {
    return null
  }

  const originalBenchChampions = lcs.champSelect.session.benchChampions || []

  if (lcs.champSelect.session.timer.phase === 'BAN_PICK') {
    const subsetChampionList = lcs.lobbyTeamBuilder.champSelect.subsetChampionList

    const newChampions = subsetChampionList
      .filter((championId) => !originalBenchChampions.some((c) => c.championId === championId))
      .filter((championId) => lcs.champSelect.currentChampion !== championId)
      .map((championId) => ({
        championId,
        isPriority: false
      }))

    return [...newChampions, ...originalBenchChampions]
  }

  return originalBenchChampions
})

const rerollsRemaining = computed(() => {
  if (!canUseBench.value) {
    return 0
  }

  return lcs.champSelect.session!.rerollsRemaining
})

// logic copied from lcux
const isChampionSwappable = (championId: number) => {
  if (!championId || !lcs.champSelect.session) {
    return false
  }

  const canPlay = lcs.champSelect.currentPickableChampionIds.has(championId)
  const waitingOnFinalizationPhase =
    lcs.champSelect.session.timer.phase === 'BAN_PICK' &&
    !lcs.lobbyTeamBuilder.champSelect.subsetChampionList.includes(championId)

  return canPlay && !waitingOnFinalizationPhase
}

// logic copied from lcux
const shouldShowRerollButton = computed(() => {
  if (!lcs.champSelect.session) {
    return false
  }

  return (
    lcs.champSelect.session.rerollsRemaining > 0 /* 特殊 hacky 情况 */ ||
    (lcs.champSelect.session.allowRerolling &&
      lcs.champSelect.session.timer.phase === 'FINALIZATION' &&
      !lcs.champSelect.session.allowSubsetChampionPicks)
  )
})

const message = useMessage()

const isRerolling = ref(false)
const isSwappingOrPicking = ref(false)

/** 加强 / 削弱 / 混合：头像右上角 8px 圆点（1.6.35 起取代 1px 绿 / 橙边框，不再和荐 / 慎抢颜色） */
const patchDot = (championId: number) => {
  const e = championAdjustment(championId)?.overallEffect
  return e === 'buffed' ? 'buff' : e === 'nerfed' ? 'nerf' : e === 'mixed' ? 'mid' : ''
}

const getBalanceValueClass = (effect?: string) => {
  switch (effect) {
    case 'buffed':
      return 'text-emerald-500 dark:text-emerald-300'
    case 'nerfed':
      return 'text-orange-500 dark:text-orange-300'
    default:
      return ''
  }
}

// complete takes effect only when in ban-pick phase
const handleBenchSwapOrPick = async (championId: number, complete = true) => {
  if (isSwappingOrPicking.value) {
    return
  }

  // isChampionSwappable makes sure lcs.champSelect.session is not null
  if (!isChampionSwappable(championId)) {
    return
  }

  isSwappingOrPicking.value = true
  try {
    if (lcs.champSelect.session!.timer.phase === 'BAN_PICK' && !lcs.champSelect.currentChampion) {
      const firstPickAction = lcs.champSelect
        .session!.actions.flat()
        .find(
          (a) =>
            a.type === 'pick' &&
            !a.completed &&
            a.actorCellId === lcs.champSelect.session!.localPlayerCellId
        )

      if (firstPickAction) {
        await lc.api.champSelect.pickOrBan(championId, complete, 'pick', firstPickAction.id)
      }
    } else {
      await lc.api.champSelect.benchSwap(championId)
    }
  } catch (error: any) {
    logger.warn(componentName, 'Failed to swap or pick champion', error)
    message.warning(
      t('auxWindow.championBench.swapFailed', {
        reason: error.message
      })
    )
  } finally {
    isSwappingOrPicking.value = false
  }
}

const handleReroll = async (grabBack = false) => {
  if (isRerolling.value) {
    return
  }

  isRerolling.value = true
  try {
    const prevId = lcs.champSelect.currentChampion

    await lc.api.champSelect.reroll()

    // 使用一个简短的延时来实现，simple workaround
    if (grabBack && prevId !== null) {
      window.setTimeout(async () => {
        if (combinedChampions.value) {
          await handleBenchSwapOrPick(prevId)
        }
      }, 25)
    }
  } catch (error: any) {
    logger.warn(componentName, 'Failed to reroll champion', error)
    message.warning(
      t('auxWindow.championBench.rerollFailed', {
        reason: error.message
      })
    )
  } finally {
    isRerolling.value = false
  }
}
</script>

<style scoped>
/* 1.6.35 角标：荐 / 慎 = 头像描边 + 底边中间半透明小牌；强弱 = 右上角圆点 */
.mi {
  position: relative;
  width: 32px;
  height: 32px;
}
.mi--cur {
  width: 36px;
  height: 36px;
}
.mi__img {
  display: block;
  box-shadow: 0 0 0 1.5px var(--vc, rgba(255, 255, 255, 0.12));
}
.mi.recommended {
  --vc: #2fbfae;
}
.mi.avoid {
  --vc: #ef5050;
}
.mi.off .mi__img {
  filter: grayscale(0.8);
  opacity: 0.75;
  cursor: not-allowed;
}
.mi__tab {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 16px;
  height: 16px;
  transform: translate(-50%, 55%);
  z-index: 2;
  pointer-events: none;
}
.mi__pd {
  position: absolute;
  right: -3px;
  top: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px #151517;
  z-index: 2;
  pointer-events: none;
}
.mi--cur .mi__pd {
  right: 1px;
  top: 1px;
}
.mi__pd.buff {
  background: #0ac8b9;
}
.mi__pd.nerf {
  background: #e5484d;
}
.mi__pd.mid {
  background: linear-gradient(135deg, #0ac8b9 50%, #e5484d 50%);
}
.hud-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-bottom: 8px;
  padding: 6px 8px;
  border: 1px solid rgba(200, 170, 110, 0.55);
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(200, 170, 110, 0.14), rgba(10, 200, 185, 0.06));
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.hud-hint:disabled {
  cursor: default;
  opacity: 0.7;
}
.hud-hint__icon {
  width: 30px;
  height: 30px;
  border-radius: 4px;
  flex-shrink: 0;
}
.hud-hint__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}
.hud-hint__text b {
  font-size: 12px;
  color: #e9cf7f;
}
.hud-hint__text small {
  font-size: 10px;
  opacity: 0.75;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hud-hint__go {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 3px;
  background: #0ac8b9;
  color: #031012;
  font-size: 11px;
  font-weight: 700;
}
</style>
