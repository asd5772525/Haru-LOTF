import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import {
  HUB_TFT_CACHE_KEY,
  type HubMode,
  buildHubTftGames,
  buildHubTftLineups,
  hubTftSummary,
  packHubTftCache,
  readHubTftCache,
  tftGameJustEnded,
  timeAgo
} from '@shared/haru/hub-tft'
import type { TftClientStatus } from '@shared/haru/tft-client'
import {
  type TftHistoryGame,
  parseTftMatchHistory,
  tftKey,
  tftMatchHistoryPath
} from '@shared/tft/match-history'
import { type Ref, computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'

import { useTftData } from '@main-window/views/tft/use-tft-data'
import { useTftMeta } from '@main-window/views/tft/use-tft-meta'

import type { StageTft } from './objects/types'

/**
 * 1.6.109：指挥台云顶模式的数据。
 * - 近五局：英雄联盟客户端本地接口 /lol-match-history/v1/products/tft/{puuid}/matches（只读自己的）；
 *   云顶独立客户端不给第三方开本机接口（只有日志），所以英雄联盟客户端没开时用上次读到的本机缓存。
 *   只在进入云顶模式、换号、一局打完时读，不轮询。
 * - 国服头部阵容：复用已有的掌盟高分段缓存（useTftMeta，主进程 6 小时刷新一次），不另外请求。
 */
export function useHubTft(opts: {
  mode: Ref<HubMode>
  tftStatus: Ref<TftClientStatus | null>
  now: Ref<number>
}) {
  const lcs = useLeagueClientStore()
  const lc = useInstance(LeagueClientRenderer)
  const { chess, traits, equips, chessById } = useTftData()
  const { metaLineups, result: metaResult, loading: metaLoading } = useTftMeta()

  const cache = readHubTftCache(safeGet(HUB_TFT_CACHE_KEY))
  const games = shallowRef<TftHistoryGame[]>(cache?.games ?? [])
  const gamesAt = ref(cache?.at ?? 0)
  const gamesPuuid = ref(cache?.puuid ?? '')
  const loading = ref(false)
  const error = ref<string | null>(null)

  const puuid = computed(() => (lcs.isConnected ? (lcs.summoner.me?.puuid ?? null) : null))

  let seq = 0
  const load = async () => {
    const id = puuid.value
    if (!id) return
    const my = ++seq
    loading.value = true
    try {
      const { data } = await lc.httpClient.get(tftMatchHistoryPath(id, 20))
      if (my !== seq || puuid.value !== id) return
      const list = parseTftMatchHistory(data, id)
      games.value = list
      gamesAt.value = Date.now()
      gamesPuuid.value = id
      error.value = null
      safeSet(HUB_TFT_CACHE_KEY, packHubTftCache(id, list, gamesAt.value))
    } catch (e: any) {
      if (my === seq) error.value = e?.message ?? String(e)
    } finally {
      if (my === seq) loading.value = false
    }
  }

  // 进入云顶模式 / 换号：读一次
  watch(
    () => [opts.mode.value, puuid.value] as const,
    ([m, id], old) => {
      if (m !== 'tft' || !id) return
      if (old && old[0] === m && old[1] === id) return
      // 换号：旧号的缓存不显示
      if (gamesPuuid.value && gamesPuuid.value !== id) games.value = []
      void load()
    },
    { immediate: true }
  )

  // 一局打完：英雄联盟客户端结算，或云顶客户端离开对局（客户端写战绩要几秒，稍等再读）
  let endTimer: ReturnType<typeof setTimeout> | undefined
  const reloadSoon = () => {
    clearTimeout(endTimer)
    endTimer = setTimeout(() => void load(), 6000)
  }
  watch(
    () => lcs.gameflow.phase ?? null,
    (p, prev) => {
      const isTft = lcs.gameflow.session?.gameData?.queue?.gameMode === 'TFT'
      if (isTft && tftGameJustEnded(prev ?? null, p)) reloadSoon()
    }
  )
  watch(
    () => opts.tftStatus.value?.phase ?? null,
    (p, prev) => {
      if (tftGameJustEnded(prev ?? null, p)) reloadSoon()
    }
  )
  onBeforeUnmount(() => clearTimeout(endTimer))

  // 腾讯资料：客户端 id（TFT16_Ahri）→ 棋子 / 羁绊 / 装备
  const lookups = computed(() => ({
    chessByKey: new Map(chess.value.map((c) => [tftKey(c.heroId), c])),
    traitByKey: new Map(traits.value.map((t) => [tftKey(t.traitKey), t])),
    equipByKey: new Map(equips.value.map((e) => [tftKey(e.key), e]))
  }))
  const equipById = computed(() => {
    const m = new Map<string, { name: string; image: string }>()
    for (const e of equips.value) {
      if (e.id) m.set(e.id, e)
      if (e.key) m.set(e.key, e)
    }
    return m
  })

  // 「3 小时前」只要分钟精度：时钟每秒走，这里每分钟才变一次
  const minute = computed(() => Math.floor(opts.now.value / 60000) * 60000)
  const stage = computed<StageTft>(() => {
    const list = games.value
    const fromCache = !!list.length && (!puuid.value || !!error.value)
    const lineups = [...metaLineups.value].sort((a, b) => a.meta.rank - b.meta.rank)
    const r = metaResult.value
    return {
      games: buildHubTftGames(list, lookups.value, minute.value, 5),
      summary: hubTftSummary(list),
      gamesEmpty: list.length
        ? ''
        : loading.value
          ? '读取中…'
          : !puuid.value
            ? '开着英雄联盟客户端时读取云顶战绩'
            : error.value
              ? '战绩读取失败，打完下一局再试'
              : '还没有云顶对局',
      gamesNote: fromCache && gamesAt.value ? `缓存 · ${timeAgo(gamesAt.value, minute.value)}` : '',
      lineups: buildHubTftLineups(
        lineups,
        { chessById: chessById.value, equipById: equipById.value, traits: traits.value },
        5
      ),
      lineupNote: r ? [r.tierLabel, r.period].filter(Boolean).join(' · ') : '',
      lineupEmpty: metaLoading.value ? '读取中…' : '暂无阵容数据，打开云顶页刷新'
    }
  })

  return { stage, reload: load }
}

function safeGet(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function safeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    // 存不下就算了
  }
}
