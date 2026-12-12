import { ref } from 'vue'

export const CONSENT_STORAGE_KEY = 'haru-consent-v1'

/** 忽略首尾空格、全角/半角空格差异，其余必须一字不差 */
export function consentPhraseMatches(input: string, phrase: string) {
  const norm = (s: string) => s.replace(/[\s\u3000]+/g, '').normalize('NFKC')
  return norm(input) === norm(phrase)
}

function readConsentDone() {
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) || 'null')
    return Boolean(v?.agreed && v?.praised)
  } catch {
    return false
  }
}

/**
 * 首次门是否已完成。
 * 完成前，其他会弹出对话框的提示（管理员、客户端异常等）一律先不弹：
 * 这些对话框会把键盘焦点锁在自己身上，导致首次门的输入框打不了字。
 */
export const consentDone = ref(typeof localStorage === 'undefined' ? true : readConsentDone())

export function markConsentDone() {
  consentDone.value = true
}
