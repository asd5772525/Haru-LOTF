/**
 * 阵容的来源和时间：卡片上写「来源 · 2026-12-16」，太旧的标「可能过期」。
 * 过期规则：早于当前云顶版本上线时间，或超过 14 天。
 */
export const STALE_DAYS = 14

/** 腾讯数据里的时间是北京时间文本「2026-12-16 11:16:16」；也接受毫秒数 */
export function parseCstTime(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(v.trim())
  if (!m) return null
  const t = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}+08:00`)
  return Number.isFinite(t) ? t : null
}

/** 2026-12-16（北京时间） */
export function formatCstDate(ms: number | null | undefined) {
  if (!ms) return ''
  const d = new Date(ms + 8 * 3600_000)
  return d.toISOString().slice(0, 10)
}

export interface Freshness {
  at: number | null
  date: string
  stale: boolean
  /** 为什么算过期（悬停提示用） */
  reason: string
}

export function lineupFreshness(
  at: string | number | null | undefined,
  opts: { patchStartAt?: number | null; patchVersion?: string | null; now?: number } = {}
): Freshness {
  const t = parseCstTime(at as any)
  const now = opts.now ?? Date.now()
  if (!t) return { at: null, date: '', stale: false, reason: '' }
  const date = formatCstDate(t)
  if (opts.patchStartAt && t < opts.patchStartAt) {
    return {
      at: t,
      date,
      stale: true,
      reason: `更新于 ${date}，早于云顶 ${opts.patchVersion ?? '当前'} 版本上线（${formatCstDate(opts.patchStartAt)}），强度和装备可能已变`
    }
  }
  const days = Math.floor((now - t) / 86400_000)
  if (days > STALE_DAYS) {
    return { at: t, date, stale: true, reason: `更新于 ${date}，已经 ${days} 天，可能不适合当前版本` }
  }
  return { at: t, date, stale: false, reason: '' }
}

/** 公告里的停机时间「12月16日7:00」→ 新版本上线时间（北京时间）；年份取公告发布时间 */
export function parsePatchReleaseAt(text: string, publishedAt: string | null | undefined): number | null {
  const pub = parseCstTime(publishedAt ?? '')
  const year = pub ? new Date(pub + 8 * 3600_000).getUTCFullYear() : new Date().getFullYear()
  const m = /(\d{1,2})月(\d{1,2})日\s*(\d{1,2})[:：](\d{2})[^。\n]{0,40}?(停机|发布|更新)/.exec(text)
  if (!m) return null
  const pad = (x: string) => x.padStart(2, '0')
  let t = Date.parse(`${year}-${pad(m[1])}-${pad(m[2])}T${pad(m[3])}:${m[4]}:00+08:00`)
  // 跨年：公告 12 月发、写的是 1 月
  if (pub && t < pub - 30 * 86400_000) t = Date.parse(`${year + 1}-${pad(m[1])}-${pad(m[2])}T${pad(m[3])}:${m[4]}:00+08:00`)
  return Number.isFinite(t) ? t : null
}

/** 腾讯阵容的视频（lineup_vid，腾讯视频 ID）→ 播放页 */
export function tencentVideoUrl(vid: string | null | undefined) {
  return vid && /^[a-z0-9]{6,20}$/i.test(vid) ? `https://v.qq.com/x/page/${vid}.html` : null
}
