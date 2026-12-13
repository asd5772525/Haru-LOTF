/** 解析仓库根目录 CHANGELOG.md（和 scripts/release-notes.cjs 规则一致），给「本次更新内容」用 */

export interface ChangelogSection {
  version: string
  /** 标题行（不含 ##），如 1.6.23（2026-12-12） */
  title: string
  body: string
}

export function cmpVersion(a: string, b: string) {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0)
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0)
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  return 0
}

export function parseChangelog(md: string): ChangelogSection[] {
  const heads: { version: string; title: string; start: number; bodyStart: number }[] = []
  const re = /^## +v?(\d+\.\d+\.\d+)[^\n]*$/gm
  let m: RegExpExecArray | null
  while ((m = re.exec(md))) {
    heads.push({
      version: m[1],
      title: m[0].replace(/^##\s+/, ''),
      start: m.index,
      bodyStart: m.index + m[0].length
    })
  }
  return heads.map((h, i) => ({
    version: h.version,
    title: h.title,
    body: md.slice(h.bodyStart, i + 1 < heads.length ? heads[i + 1].start : md.length).trim()
  }))
}

/**
 * 从上次看过的版本升级到当前版本之间的更新（新的在前）。
 * 没有上次记录或没有落在区间里的小节时，给当前版本（或不高于它的最近一节）。
 */
export function sectionsSince(md: string, lastSeen: string | null, current: string) {
  const all = parseChangelog(md).filter((s) => cmpVersion(s.version, current) <= 0)
  if (lastSeen) {
    const between = all.filter((s) => cmpVersion(s.version, lastSeen) > 0)
    if (between.length) return between
  }
  return all.slice(0, 1)
}
