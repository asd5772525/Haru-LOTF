import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { type AramHeroRank, aramHeroVerdict } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { computed, ref, watch } from 'vue'

export interface AramHeroInfo {
  verdict: 'recommended' | 'avoid' | 'neutral'
  /** 荐 / 慎 / 空 */
  label: string
  rank: number
  total: number
  winRate: number
}

/**
 * 大乱斗选人：替补席、荐/慎、换英雄与重随
 * 逻辑与辅助窗口的替补席一致（判断条件照搬客户端 lcux）
 */
export function useAramBench() {
  const lcs = useLeagueClientStore()
  const lc = useInstance(LeagueClientRenderer)
  const ipc = useInstance(AkariIpcRenderer)

  const gameMode = computed(() => lcs.gameflow.session?.gameData.queue.gameMode ?? null)

  // 海克斯大乱斗：掌盟国服英雄排行
  const aramHeroRank = ref<AramHeroRank | null>(null)
  watch(
    gameMode,
    async (mode) => {
      if (mode !== 'KIWI' || aramHeroRank.value) return
      aramHeroRank.value = await ipc
        .call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank')
        .catch(() => null)
    },
    { immediate: true }
  )

  const aramHeroMap = computed(() => {
    const map = new Map<number, { rank: number; winRate: number }>()
    for (const h of aramHeroRank.value?.heroes ?? []) map.set(h.championId, h)
    return map
  })

  const heroInfo = (championId: number | null | undefined): AramHeroInfo | null => {
    if (!championId || gameMode.value !== 'KIWI') return null
    const h = aramHeroMap.value.get(championId)
    if (!h) return null
    const total = aramHeroMap.value.size
    const verdict = aramHeroVerdict(h.rank, total)
    return {
      verdict,
      label: verdict === 'recommended' ? '荐' : verdict === 'avoid' ? '慎' : '',
      rank: h.rank,
      total,
      winRate: h.winRate
    }
  }

  const canUseBench = computed(() => {
    const s = lcs.champSelect.session
    if (!s || !s.benchEnabled) return false
    const isFinalization = s.timer.phase === 'FINALIZATION'
    const isBanPick = s.timer.phase === 'BAN_PICK'
    if (s.allowSubsetChampionPicks) return isFinalization || isBanPick
    return isFinalization
  })

  const benchChampions = computed(() => {
    const s = lcs.champSelect.session
    if (!s?.benchEnabled) return []
    const original = s.benchChampions || []
    if (s.timer.phase === 'BAN_PICK') {
      const subset = lcs.lobbyTeamBuilder.champSelect.subsetChampionList
      const extra = subset
        .filter((id) => !original.some((c) => c.championId === id))
        .filter((id) => lcs.champSelect.currentChampion !== id)
        .map((championId) => ({ championId, isPriority: false }))
      return [...extra, ...original]
    }
    return original
  })

  const isChampionSwappable = (championId: number) => {
    const s = lcs.champSelect.session
    if (!championId || !s) return false
    const canPlay = lcs.champSelect.currentPickableChampionIds.has(championId)
    const waitingOnFinalization =
      s.timer.phase === 'BAN_PICK' &&
      !lcs.lobbyTeamBuilder.champSelect.subsetChampionList.includes(championId)
    return canPlay && !waitingOnFinalization
  }

  const rerollsRemaining = computed(() =>
    canUseBench.value ? (lcs.champSelect.session?.rerollsRemaining ?? 0) : 0
  )

  const canReroll = computed(() => {
    const s = lcs.champSelect.session
    if (!s) return false
    return (
      s.rerollsRemaining > 0 ||
      (s.allowRerolling && s.timer.phase === 'FINALIZATION' && !s.allowSubsetChampionPicks)
    )
  })

  const isBusy = ref(false)

  /** 换到替补席英雄；选人阶段还没选时直接选它 */
  const swapOrPick = async (championId: number, complete = true) => {
    if (isBusy.value || !isChampionSwappable(championId)) return
    isBusy.value = true
    try {
      const s = lcs.champSelect.session!
      if (s.timer.phase === 'BAN_PICK' && !lcs.champSelect.currentChampion) {
        const action = s.actions
          .flat()
          .find((a) => a.type === 'pick' && !a.completed && a.actorCellId === s.localPlayerCellId)
        if (action) await lc.api.champSelect.pickOrBan(championId, complete, 'pick', action.id)
      } else {
        await lc.api.champSelect.benchSwap(championId)
      }
    } finally {
      isBusy.value = false
    }
  }

  const reroll = async () => {
    if (isBusy.value) return
    isBusy.value = true
    try {
      await lc.api.champSelect.reroll()
    } finally {
      isBusy.value = false
    }
  }

  return {
    gameMode,
    heroInfo,
    canUseBench,
    benchChampions,
    isChampionSwappable,
    rerollsRemaining,
    canReroll,
    isBusy,
    swapOrPick,
    reroll
  }
}
