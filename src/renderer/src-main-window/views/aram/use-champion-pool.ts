import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { computed, ref, shallowRef, watch } from 'vue'

import {
  type ChampionPool,
  type PoolGame,
  computeChampionPool,
  isPoolChampion,
  mergePoolGames,
  poolGameOf
} from './champion-pool'

const STORAGE_KEY = (puuid: string) => `haru-aram-pool-v1:${puuid}`
const PAGE = 50
const MAX_PAGES = 4
export const POOL_MIN_GAMES = 3

// 全窗口共用
const games = shallowRef<PoolGame[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const loadedFor = ref<string | null>(null)
let watching = false

/** 我的大乱斗英雄池（英雄联盟客户端战绩；结果按账号存本机，下次先显示再更新） */
export function useChampionPool() {
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()

  const load = async (force = false) => {
    const puuid = lcs.summoner.me?.puuid
    if (!puuid || loading.value) return
    if (!force && loadedFor.value === puuid) return
    loading.value = true
    error.value = null
    try {
      let cached: PoolGame[] = []
      try {
        cached = JSON.parse(localStorage.getItem(STORAGE_KEY(puuid)) ?? '[]')
      } catch {
        cached = []
      }
      if (loadedFor.value !== puuid) games.value = cached
      const fresh: PoolGame[] = []
      const known = new Set(cached.map((g) => g.gameId))
      for (let p = 0; p < MAX_PAGES; p++) {
        const { data } = await lc.api.matchHistory.getMatchHistory(puuid, p * PAGE, p * PAGE + PAGE - 1)
        const list: any[] = data?.games?.games ?? []
        for (const g of list) {
          const pg = poolGameOf(g)
          if (pg) fresh.push(pg)
        }
        // 这页已经和本机记录接上了 / 没有更多
        if (list.length < PAGE || list.some((g) => known.has(Number(g.gameId)))) break
      }
      const merged = mergePoolGames(cached, fresh)
      games.value = merged
      localStorage.setItem(STORAGE_KEY(puuid), JSON.stringify(merged))
      loadedFor.value = puuid
    } catch (e: any) {
      error.value = e?.message ?? '读取战绩失败'
    } finally {
      loading.value = false
    }
  }

  if (!watching) {
    watching = true
    // 连上客户端 / 换账号 / 一局结束后自动更新
    watch(
      () => [lcs.summoner.me?.puuid, lcs.gameflow.phase === 'EndOfGame'] as const,
      ([puuid, ended]) => {
        if (puuid) void load(!!ended)
      },
      { immediate: true }
    )
  }

  const pool = computed<ChampionPool | null>(() =>
    games.value.length ? computeChampionPool(games.value, { minGames: POOL_MIN_GAMES }) : null
  )
  const isInPool = (championId: number) => isPoolChampion(pool.value, championId, POOL_MIN_GAMES)

  return { pool, games, loading, error, load, isInPool }
}
