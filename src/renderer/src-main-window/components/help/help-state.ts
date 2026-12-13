import { ref } from 'vue'

/** 「本次更新内容」弹窗；mode=since 只看新版本，all 看全部历史 */
export const whatsNew = ref<{ show: boolean; mode: 'since' | 'all' }>({ show: false, mode: 'since' })

/** 「使用指南」弹窗，section 为要跳到的分类 */
export const guide = ref<{ show: boolean; section: string | null }>({ show: false, section: null })

export const openWhatsNew = (mode: 'since' | 'all' = 'all') => (whatsNew.value = { show: true, mode })
export const openGuide = (section: string | null = null) => (guide.value = { show: true, section })

// ---------------------------------------------------------------------------
// 页面提示条：看过可以关掉，指南里能全部恢复

const TIPS_KEY = 'haru-tips-dismissed-v1'
export const dismissedTips = ref(new Set<string>(JSON.parse(localStorage.getItem(TIPS_KEY) || '[]')))

export function dismissTip(id: string) {
  const next = new Set(dismissedTips.value)
  next.add(id)
  dismissedTips.value = next
  localStorage.setItem(TIPS_KEY, JSON.stringify([...next]))
}

export function resetTips() {
  dismissedTips.value = new Set()
  localStorage.removeItem(TIPS_KEY)
}
