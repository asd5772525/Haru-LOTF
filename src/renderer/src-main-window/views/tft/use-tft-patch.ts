import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import { HARU_NEWS_NAMESPACE } from '@shared/haru/news'
import {
  type TftPatchChange,
  type TftPatchNotesResult,
  matchPatchChampion,
  normalizePatchName
} from '@shared/haru/tft-patch'
import { computed, ref, shallowRef } from 'vue'

import { useTftData } from './use-tft-data'

// 全窗口共用一份
const result = shallowRef<TftPatchNotesResult | null>(null)
const loading = ref(false)
let requested = false

export const TFT_PATCH_DIR_TEXT = { buff: '加强', nerf: '削弱', adjust: '调整' } as const

/** 云顶版本公告里的弈子 / 羁绊改动（国服官网，主进程抓取并缓存） */
export function useTftPatch() {
  const ipc = useInstance(AkariIpcRenderer)
  const { chess } = useTftData()

  const load = async (force = false) => {
    if (loading.value) return
    loading.value = true
    try {
      result.value = await ipc.call<TftPatchNotesResult>(
        HARU_NEWS_NAMESPACE,
        'getTftPatchNotes',
        force
      )
    } catch (e: any) {
      result.value = {
        patch: result.value?.patch ?? null,
        fetchedAt: Date.now(),
        stale: true,
        error: e?.message ?? '获取失败'
      }
    } finally {
      loading.value = false
    }
  }

  if (!requested) {
    requested = true
    void load()
  }

  /** chessId → 改动 */
  const byChessId = computed(() => {
    const map = new Map<string, TftPatchChange>()
    const p = result.value?.patch
    if (!p) return map
    for (const c of p.changes) {
      if (c.kind !== 'champion') continue
      const hit = matchPatchChampion(c.name, chess.value)
      if (hit && !map.has(hit.chessId)) map.set(hit.chessId, c)
    }
    return map
  })

  /** 羁绊名 → 改动 */
  const byTraitName = computed(() => {
    const map = new Map<string, TftPatchChange>()
    for (const c of result.value?.patch?.changes ?? []) {
      if (c.kind === 'trait') map.set(normalizePatchName(c.name), c)
    }
    return map
  })

  const version = computed(() => result.value?.patch?.version ?? null)
  const url = computed(() => result.value?.patch?.url ?? null)

  return { result, loading, load, byChessId, byTraitName, version, url }
}

export function patchTipText(c: TftPatchChange, version: string | null) {
  const head = `${version ?? ''} ${TFT_PATCH_DIR_TEXT[c.dir]}`.trim()
  return `${head}：\n${c.lines.slice(0, 6).join('\n')}${c.lines.length > 6 ? '\n…' : ''}`
}
