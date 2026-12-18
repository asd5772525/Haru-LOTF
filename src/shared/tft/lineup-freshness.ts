/**
 * 阵容的来源和时间：卡片上写「来源 · 2026-12-16」。
 * 1.6.33 起：超过「只收近 N 天」（默认 7，可选 3/7/14/不限）的阵容在获取 / 导入时直接丢掉，
 * 不再用 14 天的「可能过期」灰标；只保留「早于当前云顶版本上线」这一个徽标。
 */

/** 只收近 N 天的阵容；0 = 不限 */
export const LINEUP_MAX_AGE_OPTIONS = [3, 7, 14, 0] as const
export type LineupMaxAgeDays = (typeof LINEUP_MAX_AGE_OPTIONS)[number]
export const DEFAULT_LINEUP_MAX_AGE: LineupMaxAgeDays = 7

export function normalizeMaxAge(v: unknown): LineupMaxAgeDays {
  if (v === null || v === undefined || v === '') return DEFAULT_LINEUP_MAX_AGE
  const n = Number(v)
  return (LINEUP_MAX_AGE_OPTIONS as readonly number[]).includes(n)
    ? (n as LineupMaxAgeDays)
    : DEFAULT_LINEUP_MAX_AGE
}

export const maxAgeLabel = (days: number) => (days ? `近 ${days} 天` : '不限时间')

/**
 * 是否在时间窗口内。没有日期（手动粘贴的阵容码）算在窗口内；days=0 不限。
 */
export function isWithinMaxAge(
  at: string | number | null | undefined,
  days: number,
  now = Date.now()
): boolean {
  if (!days) return true
  const t = parseCstTime(at as any)
  if (!t) return true
  return now - t <= days * 86400_000
}

/** 按时间窗口过滤，返回留下的和丢掉的数量 */
export function filterByMaxAge<T>(
  items: T[],
  at: (x: T) => string | number | null | undefined,
  days: number,
  now = Date.now()
): { kept: T[]; dropped: number } {
  const kept = items.filter((x) => isWithinMaxAge(at(x), days, now))
  return { kept, dropped: items.length - kept.length }
}

/** 过滤后几乎没剩（≤2 套）时给的提示；不需要提示返回空串 */
export function maxAgeEmptyHint(kept: number, total: number, days: number, who = '腾讯') {
  if (!days || kept > 2 || total <= kept) return ''
  return `${who}近 ${days} 天只更新了 ${kept} 套，可在设置放宽`
}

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
  void now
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

// ---------------------------------------------------------------- 1.6.42 按版本筛攻略

const seasonNo = (s: string) => {
  const m = /s\s*(\d+)/i.exec(s || '')
  return m ? Number(m[1]) : null
}

/**
 * 攻略是否属于当前版本（1.6.42 起替代「只收近 7 天」）：
 * 有版本号的按版本号比（16.24）；没有版本号的按赛季比（2026.S19 / s19）；当前版本未知时全部保留。
 */
export function isCurrentVersionLineup(
  l: { version?: string; season?: string },
  current: { version?: string; season?: string } | null | undefined
) {
  if (!current || (!current.version && !current.season)) return true
  if (l.version && current.version) return l.version === current.version
  const a = seasonNo(l.season ?? '')
  const b = seasonNo(current.season ?? '')
  return a === null || b === null || a === b
}
