import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { myChampSelectChampionId } from '@shared/haru/aram-champ-select'
import {
  type BoardRow,
  type BoardSource,
  type ClassTagKey,
  type MyChampRecord,
  type QuickView,
  buildBoardRows,
  champSelectPins,
  lowSampleThreshold,
  ownedChampionIds,
  previousRankMap,
  previousVersionOf,
  quickViewOf,
  summarizeMyAramRecord
} from '@shared/haru/aram-hero-board'
import type { AramHeroRank } from '@shared/tencent/aram-hero-rank'
import { TENCENT_DATA_NAMESPACE, type TencentHextechRank } from '@shared/tencent/hextech-rank'
import type { OpggChampionItem } from '@shared/types/opgg'
import { useLocalStorage } from '@vueuse/core'
import {
  type ComputedRef,
  type EffectScope,
  type Ref,
  type ShallowRef,
  computed,
  effectScope,
  ref,
  shallowReactive,
  shallowRef,
  watch
} from 'vue'

import { OpggRenderer } from '@main-window/shards/opgg'

import { useOpgg } from './context'

/**
 * 1.6.60：英雄榜的附加数据（国服榜 / 上版本名次 / 英雄池 / 我的战绩 / 选人置顶 / 行内速览）。
 * 大乱斗页选人前后会各挂一个 OpggView，这里的数据跟页面无关，放模块级只取一次。
 */
export interface AramBoard {
  /** 用户选的来源（国服 / 全球） */
  preferredSource: Ref<BoardSource>
  /** 实际在用的来源（国服没数据时退回全球） */
  source: ComputedRef<BoardSource>
  rows: ComputedRef<BoardRow[]>
  heroRank: ShallowRef<AramHeroRank | null>
  /** 上个版本名次；null = 没有可比数据 */
  prevRanks: ComputedRef<Map<number, number> | null>
  lowSampleThreshold: ComputedRef<number>
  classFilter: Ref<ClassTagKey | null>
  ownedOnly: Ref<boolean>
  /** 能用的英雄；null = 没连客户端 / 没取到 */
  owned: ShallowRef<Set<number> | null>
  myRecord: ShallowRef<Map<number, MyChampRecord> | null>
  /** 选人里的当前英雄 + 替补席 */
  pins: ComputedRef<number[]>
  /** 行内速览：没取过时排队取（只取看得到的行） */
  quickView: (id: number) => QuickView | null | undefined
}

/** 行内速览缓存放模块级：换页面回来不用重取 */
const quick = shallowReactive(new Map<number, QuickView | null>())
const queued = new Set<number>()

let board: { ctx: ReturnType<typeof useOpgg>; value: AramBoard; scope: EffectScope } | null = null

export function useAramBoard(): AramBoard {
  const opgg = useOpgg()
  if (board?.ctx === opgg) return board.value
  // 大乱斗页重新挂载会新建 OP.GG 上下文：旧的监听停掉，跟着新的上下文走
  board?.scope.stop()
  const ipc = useInstance(AkariIpcRenderer)
  const og = useInstance(OpggRenderer)
  const lc = useInstance(LeagueClientRenderer)
  const lcs = useLeagueClientStore()
  const scope = effectScope(true)
  const value = scope.run(() => createBoard(ipc, og, lc, lcs, opgg))!
  board = { ctx: opgg, value, scope }
  return value
}

function createBoard(
  ipc: AkariIpcRenderer,
  og: OpggRenderer,
  lc: LeagueClientRenderer,
  lcs: ReturnType<typeof useLeagueClientStore>,
  opgg: ReturnType<typeof useOpgg>
): AramBoard {
  const preferredSource = useLocalStorage<BoardSource>('haru-aram-board-source-v1', 'tencent')
  const ownedOnly = useLocalStorage('haru-aram-board-owned-only-v1', false)
  const classFilter = ref<ClassTagKey | null>(null)

  // ===== 国服版本榜（和选人页荐 / 慎同一份） =====
  const heroRank = shallowRef<AramHeroRank | null>(null)
  let heroRankAt = 0
  const loadHeroRank = async () => {
    if (Date.now() - heroRankAt < 60e3) return
    heroRankAt = Date.now()
    const r = await ipc.call<AramHeroRank | null>(TENCENT_DATA_NAMESPACE, 'getAramHeroRank').catch(() => null)
    if (r?.heroes.length) heroRank.value = r
  }
  // OP.GG 榜刷新时顺便重取国服（主进程有缓存）
  watch(opgg.champions, () => void loadHeroRank(), { immediate: true })

  const merged = computed(() =>
    buildBoardRows(preferredSource.value, opgg.champions.value?.data ?? [], heroRank.value?.heroes ?? [])
  )
  const source = computed(() => merged.value.source)
  const rows = computed(() => merged.value.rows)

  // ===== 上个版本名次（OP.GG） =====
  const prevList = shallowRef<{ key: string; data: OpggChampionItem[] } | null>(null)
  watch(
    [opgg.champions, opgg.versions, opgg.version, opgg.region, opgg.tier],
    async ([champions, versions, version, region, tier]) => {
      if (!champions?.data.length) return
      if (previousRankMap(champions.data, null)) return // 榜里自带 rank_prev_patch
      const prev = previousVersionOf(versions, version)
      if (!prev) return
      const key = `${region}|${tier}|${prev}`
      if (prevList.value?.key === key) return
      try {
        const { data } = await og.api.getChampions(region, 'aram', { tier, version: prev })
        prevList.value = { key, data: data?.data ?? [] }
      } catch {
        prevList.value = { key, data: [] }
      }
    },
    { immediate: true }
  )
  const prevRanks = computed(() => {
    const cur = opgg.champions.value?.data ?? []
    const prev = previousVersionOf(opgg.versions.value, opgg.version.value)
    const key = `${opgg.region.value}|${opgg.tier.value}|${prev}`
    return previousRankMap(cur, prevList.value?.key === key ? prevList.value.data : null)
  })

  const threshold = computed(() => lowSampleThreshold(rows.value.map((r) => r.pickRate)))

  // ===== 我的英雄池 / 我的战绩（LCU） =====
  const owned = shallowRef<Set<number> | null>(null)
  const myRecord = shallowRef<Map<number, MyChampRecord> | null>(null)
  /** 本地战绩最近 200 局（两页）→ 每个英雄的大乱斗战绩 */
  const loadMyRecord = async (puuid: string) => {
    const pages = await Promise.all(
      [
        [0, 99],
        [100, 199]
      ].map(([b, e]) =>
        lc.api.matchHistory
          .getMatchHistory(puuid, b, e)
          .then(({ data }) => data?.games?.games ?? [])
          .catch(() => [])
      )
    )
    if (lcs.summoner.me?.puuid === puuid) myRecord.value = summarizeMyAramRecord(pages.flat(), puuid)
  }
  watch(
    () => (lcs.isConnected ? (lcs.summoner.me?.puuid ?? null) : null),
    (puuid) => {
      owned.value = null
      myRecord.value = null
      if (!puuid) return
      lc.api.champions
        .getOwnedChampionsMinimal()
        .then(({ data }) => {
          if (lcs.summoner.me?.puuid === puuid) owned.value = ownedChampionIds(data)
        })
        .catch(() => {})
      void loadMyRecord(puuid)
    },
    { immediate: true }
  )
  // 打完一局回来重算战绩
  watch(
    () => lcs.gameflow.phase,
    (ph, old) => {
      const puuid = lcs.summoner.me?.puuid
      if (puuid && ph === 'EndOfGame' && old !== 'EndOfGame') void loadMyRecord(puuid)
    }
  )

  // ===== 选人联动 =====
  const pins = computed(() => {
    if (lcs.gameflow.phase !== 'ChampSelect' || !lcs.champSelect.session) return []
    const s = lcs.champSelect.session
    return champSelectPins(
      myChampSelectChampionId(s as any, lcs.champSelect.currentChampion),
      s.benchEnabled ? s.benchChampions : []
    )
  })

  // ===== 行内速览（掌盟单英雄数据，按需排队，2 个并发） =====
  const queue: number[] = []
  let running = 0
  const isBoots = (id: number) => !!lcs.gameData.items?.[id]?.categories?.includes('Boots')
  const pump = () => {
    while (running < 2 && queue.length) {
      const id = queue.shift()!
      running++
      ipc
        .call<TencentHextechRank | null>(TENCENT_DATA_NAMESPACE, 'getHextechAugmentRank', id)
        .then((r) => quick.set(id, quickViewOf(r, isBoots)))
        .catch(() => quick.set(id, null))
        .finally(() => {
          running--
          pump()
        })
    }
  }
  const quickView = (id: number) => {
    if (quick.has(id)) return quick.get(id)
    if (!queued.has(id)) {
      queued.add(id)
      queue.push(id)
      // 渲染里只登记，下个微任务再发请求（不在渲染时改响应式数据）
      queueMicrotask(pump)
    }
    return undefined
  }

  return {
    preferredSource,
    source,
    rows,
    heroRank,
    prevRanks,
    lowSampleThreshold: threshold,
    classFilter,
    ownedOnly,
    owned,
    myRecord,
    pins,
    quickView
  }
}
