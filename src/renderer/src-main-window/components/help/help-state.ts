import { ref } from 'vue'

/** 「本次更新内容」弹窗；mode=since 只看新版本，all 看全部历史 */
export const whatsNew = ref<{ show: boolean; mode: 'since' | 'all' }>({ show: false, mode: 'since' })

export const openWhatsNew = (mode: 'since' | 'all' = 'all') => (whatsNew.value = { show: true, mode })

/** 1.6.97：弹窗组件改成异步加载，「上次看过的版本」在启动时就记下（原来放在弹窗组件里） */
export const LAST_SEEN_KEY = 'haru-last-seen-version-v1'
export const lastSeenAtOpen =
  typeof localStorage === 'undefined' ? null : localStorage.getItem(LAST_SEEN_KEY)

/** 更新后第一次打开（首次门完成后）弹出本次更新内容；全新安装不弹，只记下版本 */
export function checkWhatsNewOnVersion(version: string | null | undefined, consentDone: boolean) {
  if (!consentDone || !version || version === '0.0.0') return
  const last = localStorage.getItem(LAST_SEEN_KEY)
  if (last !== version) {
    localStorage.setItem(LAST_SEEN_KEY, version)
    if (last) openWhatsNew('since')
  }
}
