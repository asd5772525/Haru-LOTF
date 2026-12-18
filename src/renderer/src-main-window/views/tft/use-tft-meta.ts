import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { TENCENT_DATA_NAMESPACE } from '@shared/tencent/hextech-rank'
import { type MetaLineup, type MetaLineupsResult, metaAge } from '@shared/tft/meta-lineups'
import {
  type MetaTftLineup,
  type ZmDetail,
  type ZmPosition,
  buildMetaTftLineup
} from '@shared/tft/meta-normalize'
import { computed, ref, shallowRef, triggerRef } from 'vue'

import { useTftData } from './use-tft-data'

/**
 * 1.6.42 高分段推荐阵容（渲染进程）：主进程拉掌盟 / MetaTFT 统计并缓存，这里结合棋子表拼名字、
 * 整理成 TftLineup（和腾讯攻略一样能看详情、复制阵容码、设为小窗）。
 * - 打开页面先拿缓存秒开，再按需刷新（主进程自己每 6 小时刷新，并在更新时推送事件）；
 * - 点开一套阵容时按需拉详情（等级分布、装备、站位、过渡阵容），拿到后重新整理这一套；
 * - 版本 / 赛季变化：主进程清缓存并推送 version 事件 → 这里清详情、强制重下棋子 / 装备表。
 */

export interface TftMetaDetailResult {
  detail: ZmDetail | null
  position: ZmPosition | null
  fetchedAt: number
  fromCache?: boolean
  error?: string
}

const VERSION_KEY_STORAGE = 'haru-tft-version-key-v1'

const result = shallowRef<MetaLineupsResult | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const details = shallowRef(new Map<string, TftMetaDetailResult>())
const detailLoading = ref(new Set<string>())
let ipc: AkariIpcRenderer | null = null
let started = false

function bindIpc() {
  if (!ipc) ipc = useInstance(AkariIpcRenderer)
  return ipc
}

async function load(force = false) {
  const i = ipc
  if (!i) return
  loading.value = true
  try {
    if (!result.value && !force) {
      const peek = await i.call<MetaLineupsResult | null>(TENCENT_DATA_NAMESPACE, 'peekTftMeta').catch(() => null)
      if (peek) result.value = peek
    }
    const r = await i.call<MetaLineupsResult | null>(TENCENT_DATA_NAMESPACE, 'getTftMeta', force)
    if (r) result.value = r
    error.value = r ? (r.fromCache ? (r.error ?? '刷新失败，显示缓存') : null) : '高分段数据获取失败'
  } catch (e: any) {
    error.value = e?.message ?? String(e)
  } finally {
    loading.value = false
  }
}

async function loadDetail(m: Pick<MetaLineup, 'key' | 'detailParams' | 'source'>) {
  const i = ipc
  if (!i || m.source !== 'zm' || !m.detailParams) return
  if (details.value.has(m.key) || detailLoading.value.has(m.key)) return
  detailLoading.value = new Set(detailLoading.value).add(m.key)
  try {
    const d = await i.call<TftMetaDetailResult>(TENCENT_DATA_NAMESPACE, 'getTftMetaDetail', m.key, m.detailParams)
    if (d) {
      details.value.set(m.key, d)
      triggerRef(details)
    }
  } finally {
    const s = new Set(detailLoading.value)
    s.delete(m.key)
    detailLoading.value = s
  }
}

/** 主窗口启动时调用一次：拿缓存、订阅主进程推送、检查版本键 */
export function startTftMetaAutoSync() {
  const i = bindIpc()
  if (started) return
  started = true
  const { forceRefresh } = useTftData()
  i.onEvent(
    TENCENT_DATA_NAMESPACE,
    'tft-meta-updated',
    (e: { kind: 'meta' | 'version'; versionKey: string; result?: MetaLineupsResult }) => {
      if (e.kind === 'version') {
        // 新补丁 / 新赛季：详情全部作废，棋子 / 装备 / 攻略整份重下
        details.value = new Map()
        localStorage.setItem(VERSION_KEY_STORAGE, e.versionKey)
        void forceRefresh()
      }
      if (e.result) {
        result.value = e.result
        error.value = null
      }
    }
  )
  void load()
  void i
    .call<string>(TENCENT_DATA_NAMESPACE, 'checkTftVersion')
    .then((key) => {
      if (!key) return
      const prev = localStorage.getItem(VERSION_KEY_STORAGE)
      localStorage.setItem(VERSION_KEY_STORAGE, key)
      // Haru 关着的时候换了版本：主进程已清缓存，这边棋子表也整份重下
      if (prev && prev !== key) {
        details.value = new Map()
        void forceRefresh()
      }
    })
    .catch(() => null)
}

export function useTftMeta() {
  bindIpc()
  const { chess, traits, equips, lineups: guides, meta } = useTftData()

  /** 整理好的高分段阵容（棋子表里找不到的整套丢掉） */
  const metaLineups = computed<MetaTftLineup[]>(() => {
    const r = result.value
    if (!r || !chess.value.length) return []
    const ctx = { chess: chess.value, traits: traits.value, equips: equips.value }
    const out: MetaTftLineup[] = []
    for (const m of r.lineups) {
      const d = details.value.get(m.key)
      const l = buildMetaTftLineup(m, ctx, {
        sourceLabel: r.source === 'zm' ? `国服掌盟${r.tierLabel}` : 'MetaTFT 外服高分段',
        tierLabel: r.tierLabel,
        statDate: r.statDate,
        period: r.period,
        season: meta.value?.season ?? '',
        detail: d?.detail ?? null,
        position: d?.position ?? null,
        guides: guides.value
      })
      if (l) out.push(l)
    }
    return out
  })

  const dropped = computed(() => (result.value?.lineups.length ?? 0) - metaLineups.value.length)
  const age = computed(() => metaAge(result.value?.statDate ?? ''))

  const rawOf = (l: MetaTftLineup) => result.value?.lineups.find((m) => m.key === l.meta.key) ?? null

  const ensureDetail = (l: MetaTftLineup) => {
    const m = rawOf(l)
    if (m) void loadDetail(m)
  }

  return {
    result,
    metaLineups,
    dropped,
    age,
    loading,
    error,
    details,
    detailLoading,
    load,
    ensureDetail,
    rawOf
  }
}
