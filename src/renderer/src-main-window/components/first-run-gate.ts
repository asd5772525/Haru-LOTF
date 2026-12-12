export const CONSENT_STORAGE_KEY = 'haru-consent-v1'

/** 忽略首尾空格、全角/半角空格差异，其余必须一字不差 */
export function consentPhraseMatches(input: string, phrase: string) {
  const norm = (s: string) => s.replace(/[\s\u3000]+/g, '').normalize('NFKC')
  return norm(input) === norm(phrase)
}
