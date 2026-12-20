import { useSelfUpdateStore } from '@renderer-shared/shards/self-update/store'
import { normalizeDownloadPageUrl, resolveDownloadPageUrl } from '@shared/haru/download-page'
import { computed, ref } from 'vue'

const STORAGE_KEY = 'haru.downloadPageUrl'

function load() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

/** 全局共享：设置里改了，弹窗/侧栏立刻生效 */
const custom = ref(load())

/** 下载页地址（设置 › 关于里可自定义，留空用默认） */
export function useDownloadPage() {
  const sus = useSelfUpdateStore()
  const url = computed(() => resolveDownloadPageUrl(custom.value, sus.releaseInfo?.description))

  /** 返回 false 表示地址不合法（没有保存） */
  const setCustom = (raw: string) => {
    const s = raw.trim()
    if (s && !normalizeDownloadPageUrl(s)) return false
    custom.value = s
    try {
      if (s) localStorage.setItem(STORAGE_KEY, s)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // 写不进去只影响本次
    }
    return true
  }

  return { url, custom, setCustom }
}
