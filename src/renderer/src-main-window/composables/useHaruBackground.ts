import haruBackground from '@renderer-shared/assets/background/haru-bg.jpg'
import { computed, ref, watch } from 'vue'

/**
 * Haru 原画背景：随软件打包的原创图（不联网、不使用游戏官方原画）。
 * 选「个人资料皮肤」且已连接客户端时以个人资料皮肤为准，否则用这张。
 */
// v3：海克斯金·精修版 —— 原画默认关闭，开启时也只以 ≤8% 的可见度垫底；六边形底纹已移除
const PREF_KEY = 'haru-bg-v3'
const OLD_KEYS = ['haru-bg-v2', 'haru-bg-v1']

export interface BackgroundPref {
  /** 使用 Haru 原画（开启时可见度 ≤ 8%） */
  art: boolean
}

export const DEFAULT_BACKGROUND_PREF: BackgroundPref = { art: false }

/** 原画 / 个人资料皮肤图层的最大可见度 */
export const ART_MAX_OPACITY = 0.08

export const parseBackgroundPref = (raw: string | null): BackgroundPref => {
  try {
    const v = JSON.parse(raw || '{}')
    return { art: typeof v?.art === 'boolean' ? v.art : DEFAULT_BACKGROUND_PREF.art }
  } catch {
    return { ...DEFAULT_BACKGROUND_PREF }
  }
}

const read = (): BackgroundPref => {
  try {
    OLD_KEYS.forEach((k) => localStorage.removeItem(k))
    return parseBackgroundPref(localStorage.getItem(PREF_KEY))
  } catch {
    return { ...DEFAULT_BACKGROUND_PREF }
  }
}

export const backgroundPref = ref<BackgroundPref>(read())
watch(backgroundPref, (v) => localStorage.setItem(PREF_KEY, JSON.stringify(v)), { deep: true })

export function useHaruBackground() {
  const url = computed(() => (backgroundPref.value.art ? (haruBackground as string) : null))
  return { pref: backgroundPref, url }
}
