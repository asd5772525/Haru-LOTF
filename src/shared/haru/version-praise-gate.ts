/**
 * 1.6.53：每到双数版本（末位补丁号为偶数，如 1.6.54），第一次打开要输入一次「我承认haru真帅」，
 * 不输入就在倒计时结束后自动关闭。同一版本输对一次后不再问。
 * 1.6.80：一天（本地日期）最多问一次——今天已经在任何版本上输对过，就不再问。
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

/** 通过记录：在哪个版本、哪一天（本地日期 YYYY-MM-DD）输对的 */
export interface VersionPraisePass {
  version: string | null
  day: string | null
}

/** 本地日期 YYYY-MM-DD */
export function localDay(ts: number = Date.now()): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 读存储：1.6.80 起是 JSON {version, day}；之前只存了版本号（没有日期） */
export function parseVersionPraisePass(raw: string | null | undefined): VersionPraisePass {
  if (!raw) return { version: null, day: null }
  try {
    const v = JSON.parse(raw) as Partial<VersionPraisePass> | null
    if (v && typeof v === 'object')
      return {
        version: typeof v.version === 'string' ? v.version : null,
        day: typeof v.day === 'string' ? v.day : null
      }
  } catch {
    // 旧格式：纯版本号
  }
  return { version: raw.trim() || null, day: null }
}

export function serializeVersionPraisePass(p: VersionPraisePass): string {
  return JSON.stringify({ version: p.version, day: p.day })
}

/**
 * 要不要问：双数版本 + 这个版本还没输对过 + 今天还没在任何版本上输对过。
 * passed 也接受旧格式的版本号字符串（视为没有日期）。
 */
export function needsVersionPraise(
  version: string | null | undefined,
  passed: VersionPraisePass | string | null,
  today: string = localDay()
): boolean {
  if (!isEvenVersion(version)) return false
  const p = typeof passed === 'string' || passed === null ? parseVersionPraisePass(passed) : passed
  if (p.version === String(version).trim()) return false
  return p.day !== today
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
