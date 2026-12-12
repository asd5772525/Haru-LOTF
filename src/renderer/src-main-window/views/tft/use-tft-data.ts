import type { TeamPlannerData } from '@shared/tft/team-code'
import {
  TENCENT_TFT_URLS,
  type TftChess,
  type TftDataMeta,
  type TftEquip,
  type TftHex,
  type TftLineup,
  type TftTrait,
  parseChess,
  parseEquips,
  parseHexes,
  parseLineups,
  parseLooseJson,
  parseMeta,
  parseTraits
} from '@shared/tft/tencent-data'
import { computed, ref, shallowRef } from 'vue'

/**
 * 云顶数据：腾讯官方资料库 + 客户端 Team Planner 英雄表
 * 模块级单例，各标签页共享；失败时用上次成功的本地缓存
 */

const CACHE_KEY = 'tft-tencent-data-v1'

interface CachedRaw {
  savedAt: number
  chess: any
  race: any
  job: any
  equip: any
  lineups: any
  hex?: any
}

const chess = shallowRef<TftChess[]>([])
const traits = shallowRef<TftTrait[]>([])
const equips = shallowRef<TftEquip[]>([])
const lineups = shallowRef<TftLineup[]>([])
const hexes = shallowRef<TftHex[]>([])
const meta = shallowRef<TftDataMeta | null>(null)
const savedAt = ref<number | null>(null)
const isLoading = ref(false)
const error = ref<string | null>(null)
const fromCache = ref(false)

const teamPlanner = shallowRef<TeamPlannerData | null>(null)
const teamPlannerError = ref<string | null>(null)

function apply(raw: CachedRaw) {
  chess.value = parseChess(raw.chess)
  traits.value = [...parseTraits(raw.race, 'race'), ...parseTraits(raw.job, 'job')]
  equips.value = parseEquips(raw.equip)
  lineups.value = parseLineups(raw.lineups)
  hexes.value = raw.hex ? parseHexes(raw.hex) : []
  meta.value = parseMeta(raw.chess)
  savedAt.value = raw.savedAt
}

async function fetchText(url: string, signal?: AbortSignal) {
  const res = await fetch(`${url}?t=${Math.floor(Date.now() / 600000)}`, { signal })
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return parseLooseJson(await res.text())
}

let loadingPromise: Promise<void> | null = null

async function load(force = false) {
  if (loadingPromise) return loadingPromise
  if (!force && chess.value.length > 0) return

  loadingPromise = (async () => {
    isLoading.value = true
    error.value = null
    try {
      const [c, r, j, e, l, h] = await Promise.all([
        fetchText(TENCENT_TFT_URLS.chess),
        fetchText(TENCENT_TFT_URLS.race),
        fetchText(TENCENT_TFT_URLS.job),
        fetchText(TENCENT_TFT_URLS.equip),
        fetchText(TENCENT_TFT_URLS.lineups),
        // 强化符文名称只用于显示阵容推荐，失败不影响其它数据
        fetchText(TENCENT_TFT_URLS.hex).catch(() => null)
      ])
      const raw: CachedRaw = {
        savedAt: Date.now(),
        chess: c,
        race: r,
        job: j,
        equip: e,
        lineups: l,
        hex: h
      }
      apply(raw)
      fromCache.value = false
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(raw))
      } catch {
        // 缓存写不进去不影响使用
      }
    } catch (err: any) {
      error.value = err?.message ?? String(err)
      if (chess.value.length === 0) {
        try {
          const cached = localStorage.getItem(CACHE_KEY)
          if (cached) {
            apply(JSON.parse(cached))
            fromCache.value = true
          }
        } catch {
          // ignore
        }
      }
    } finally {
      isLoading.value = false
      loadingPromise = null
    }
  })()

  return loadingPromise
}

async function loadTeamPlanner(getter: () => Promise<{ data: TeamPlannerData }>) {
  try {
    teamPlannerError.value = null
    const { data } = await getter()
    teamPlanner.value = data
  } catch (err: any) {
    teamPlannerError.value = err?.message ?? String(err)
  }
}

const chessById = computed(() => new Map(chess.value.map((c) => [c.heroId, c])))
const equipByKey = computed(() => new Map(equips.value.map((e) => [e.key, e])))
const hexByKey = computed(() => new Map(hexes.value.map((h) => [h.key, h])))

export function useTftData() {
  return {
    chess,
    traits,
    equips,
    lineups,
    hexes,
    hexByKey,
    meta,
    savedAt,
    isLoading,
    error,
    fromCache,
    teamPlanner,
    teamPlannerError,
    chessById,
    equipByKey,
    load,
    loadTeamPlanner
  }
}
