import { ref } from 'vue'

/** 「本次更新内容」弹窗；mode=since 只看新版本，all 看全部历史 */
export const whatsNew = ref<{ show: boolean; mode: 'since' | 'all' }>({ show: false, mode: 'since' })

export const openWhatsNew = (mode: 'since' | 'all' = 'all') => (whatsNew.value = { show: true, mode })
