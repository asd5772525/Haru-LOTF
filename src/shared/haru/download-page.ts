/** 手动下载页默认地址（在线更新失败时跳转） */
export const HARU_DOWNLOAD_PAGE_URL = 'https://github.page.gd/?c=haru'

/**
 * 1.6.51：从发布说明里读下载页地址，方便不发新版也能换链接。
 * 发布说明（CHANGELOG 对应版本那一节）里写一行 `下载页：https://...` 即可（中英文冒号都行）。
 */
export function parseDownloadPageFromNotes(text: string | null | undefined): string | null {
  if (!text) return null
  const m = text.match(/下载页\s*[:：]\s*<?(https?:\/\/[^\s<>)\]]+)/)
  return m ? normalizeDownloadPageUrl(m[1]) : null
}

/** 只接受 http(s) 地址；不合法返回 null */
export function normalizeDownloadPageUrl(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim()
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

/** 优先级：用户自定义 > 发布说明里写的 > 默认 */
export function resolveDownloadPageUrl(custom?: string | null, notes?: string | null): string {
  return (
    normalizeDownloadPageUrl(custom) ?? parseDownloadPageFromNotes(notes) ?? HARU_DOWNLOAD_PAGE_URL
  )
}
