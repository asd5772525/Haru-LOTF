import haruBackground from '@renderer-shared/assets/background/haru-bg.jpg'
import { computed, ref, watch } from 'vue'

/**
 * Haru 原画背景：随软件打包的原创图（不联网、不使用游戏官方原画）。
 * 选「个人资料皮肤」且已连接客户端时以个人资料皮肤为准，否则用这张。
 */
const PREF_KEY = 'haru-bg-v2'

export interface BackgroundPref {
  /** 使用 Haru 原画 */
  art: boolean
  /** 六边形底纹 */
  pattern: boolean
}

const DEFAULT: BackgroundPref = { art: true, pattern: true }

const read = (): BackgroundPref => {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }
  } catch {
    return { ...DEFAULT }
  }
}

export const backgroundPref = ref<BackgroundPref>(read())
watch(backgroundPref, (v) => localStorage.setItem(PREF_KEY, JSON.stringify(v)), { deep: true })

export function useHaruBackground() {
  const url = computed(() => (backgroundPref.value.art ? (haruBackground as string) : null))
  return { pref: backgroundPref, url }
}
