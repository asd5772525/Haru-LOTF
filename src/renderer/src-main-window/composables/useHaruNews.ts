import { useInstance } from '@renderer-shared/shards'
import { AkariIpcRenderer } from '@renderer-shared/shards/ipc'
import {
  type ActivitiesResult,
  type AramPatchNotesResult,
  HARU_NEWS_NAMESPACE,
  type PatchEntry
} from '@shared/haru/news'
import { computed, ref, shallowRef } from 'vue'

// 全窗口共用一份：大乱斗资讯栏、选人面板、活动页都读这里
const patchNotes = shallowRef<AramPatchNotesResult | null>(null)
const patchLoading = ref(false)
const activities = shallowRef<ActivitiesResult | null>(null)
const activitiesLoading = ref(false)

/** 版本资讯与活动（腾讯国服官网公告，主进程抓取并缓存） */
export function useHaruNews() {
  const ipc = useInstance(AkariIpcRenderer)

  const loadPatchNotes = async (force = false) => {
    if (patchLoading.value) return
    if (patchNotes.value && !force && !patchNotes.value.stale) return
    patchLoading.value = true
    try {
      patchNotes.value = await ipc.call<AramPatchNotesResult>(
        HARU_NEWS_NAMESPACE,
        'getAramPatchNotes',
        force
      )
    } catch (e: any) {
      patchNotes.value = {
        patches: patchNotes.value?.patches ?? [],
        fetchedAt: Date.now(),
        stale: true,
        error: e?.message ?? '获取失败'
      }
    } finally {
      patchLoading.value = false
    }
  }

  const loadActivities = async (force = false) => {
    if (activitiesLoading.value) return
    if (activities.value && !force && !activities.value.stale) return
    activitiesLoading.value = true
    try {
      activities.value = await ipc.call<ActivitiesResult>(
        HARU_NEWS_NAMESPACE,
        'getActivities',
        force
      )
    } catch (e: any) {
      activities.value = {
        items: activities.value?.items ?? [],
        fetchedAt: Date.now(),
        stale: true,
        error: e?.message ?? '获取失败'
      }
    } finally {
      activitiesLoading.value = false
    }
  }

  /** 最近两个版本里海克斯大乱斗的英雄调整：championId → 最近一次的条目 */
  const latestChampionChanges = computed(() => {
    const map = new Map<number, PatchEntry & { version: string }>()
    // 从旧到新覆盖，同一英雄保留最新版本的改动
    for (const p of [...(patchNotes.value?.patches ?? [])].reverse()) {
      for (const g of p.groups) {
        if (g.title !== '英雄') continue
        for (const e of g.entries) {
          if (e.championId) map.set(e.championId, { ...e, version: p.version })
        }
      }
    }
    return map
  })

  return {
    patchNotes,
    patchLoading,
    loadPatchNotes,
    activities,
    activitiesLoading,
    loadActivities,
    latestChampionChanges
  }
}
