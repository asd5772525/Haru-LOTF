/**
 * 1.6.53：每到双数版本（末位补丁号为偶数，如 1.6.54），第一次打开要输入一次「我承认haru真帅」，
 * 不输入就在倒计时结束后自动关闭。同一版本输对一次后不再问。
 */
export const VERSION_PRAISE_PHRASE = '我承认haru真帅'
export const VERSION_PRAISE_STORAGE_KEY = 'haru-version-praise-v1'
export const VERSION_PRAISE_TIMEOUT_S = 60

/** 末位数字为偶数的正式版本；带预发布后缀也按数字部分算 */
export function isEvenVersion(version: string | null | undefined): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version ?? '').trim())
  if (!m) return false
  return Number(m[3]) % 2 === 0
}

export function needsVersionPraise(
  version: string | null | undefined,
  passedVersion: string | null
): boolean {
  return isEvenVersion(version) && passedVersion !== String(version).trim()
}

/** 忽略空格（含全角）和大小写，其余一字不差 */
export function versionPraiseMatches(input: string): boolean {
  const norm = (s: string) =>
    s
      .normalize('NFKC')
      .replace(/[\s\u3000]+/g, '')
      .toLowerCase()
  return norm(input) === norm(VERSION_PRAISE_PHRASE)
}
