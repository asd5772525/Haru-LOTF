/**
 * 云顶之弈版本公告（国服官网「19.2云顶之弈版本更新公告」）→ 每个弈子 / 羁绊的强弱改动。
 *
 * 正文结构（htmlToText 之后一行一段）：
 *   羁绊
 *   法师：虽然……（说明段）
 *   【法师】 (6)层级全队法术加成：30% → 35%
 *   (6)层级【法师】法术加成：75% → 80%
 *   弈子：1费
 *   莉莉娅和妮蔻：虽然……（说明段）
 *   【莉莉娅】
 *   治疗量：305/375/575/775法术加成 → 330/400/600/800法术加成
 *   强化符文 / 装备 / 神器 / 小型改动 …（不关心）
 *
 * 强弱只看数值方向：变大算加强，法力值 / 冷却 / 惩罚 / 所需次数这类变小才算加强；
 * 没有数值的改动（修 BUG、重做）记作「调整」，有说明段时再看说明里写的加强 / 削弱。
 */
import type { NewsListItem } from './news'

export type TftPatchDir = 'buff' | 'nerf' | 'adjust'

export interface TftPatchChange {
  /** 公告里的名字（去掉空格），如「阿卡丽(K/DA)」 */
  name: string
  kind: 'champion' | 'trait'
  dir: TftPatchDir
  lines: string[]
  /** 设计师说明（可能为空） */
  note?: string
  /** 弈子费用（公告「弈子：N费」小节；5费及以上记 5） */
  cost?: number
}

/** 公告里弈子 / 羁绊以外的段落 */
export type TftExtraSection = '系统改动' | '强化符文' | '装备' | '神器' | '小型改动' | 'BUG修复'

export interface TftPatchExtra {
  section: TftExtraSection
  /** 【名字】或冒号前的名字；没有名字的系统说明为空 */
  name: string
  dir: TftPatchDir
  lines: string[]
  note?: string
}

export interface TftPatchNotes {
  version: string
  docId: string
  url: string
  publishedAt: string
  /** 版本上线时间（公告里的停机 / 发布时间，北京时间 ms）；读不到为 null */
  releaseAt?: number | null
  changes: TftPatchChange[]
  /** 强化符文 / 装备 / 神器 / 系统 / 小型改动 / BUG 修复（1.6.33 起；旧缓存没有） */
  extras?: TftPatchExtra[]
  /** 1.6.93：已并进 changes 的版本内热补丁（新到旧） */
  hotfixes?: { title: string; date: string; docId: string; url: string; publishedAt: string }[]
}

export interface TftPatchNotesResult {
  patch: TftPatchNotes | null
  fetchedAt: number
  stale: boolean
  error?: string
}

const TFT_PATCH_TITLE = /^(\d+)\.(\d+)\s*云顶之弈版本更新公告$/

/** 云顶版本公告（按版本号从新到旧，去重） */
export function findTftPatchNotes(items: NewsListItem[]) {
  const out: { version: string; item: NewsListItem; major: number; minor: number }[] = []
  for (const item of items) {
    const m = TFT_PATCH_TITLE.exec(item.title.trim())
    if (!m) continue
    out.push({ version: `${m[1]}.${m[2]}`, item, major: Number(m[1]), minor: Number(m[2]) })
  }
  out.sort((a, b) => b.major - a.major || b.minor - a.minor)
  const seen = new Set<string>()
  return out
    .filter((p) => (seen.has(p.version) ? false : (seen.add(p.version), true)))
    .map(({ version, item }) => ({ version, item }))
}

const ARROW = /\s*(?:→|⇒|->)\s*/
const LOWER_IS_BETTER = /法力|冷却|惩罚|所需|需要|最低生命|花费|费用|消耗|施法时间|前摇/
const NUM = /\d+(?:\.\d+)?/g

/** 一行改动的方向：+1 加强，-1 削弱，0 看不出 */
export function lineDirection(line: string): number {
  const parts = line.split(ARROW)
  if (parts.length !== 2) return 0
  let [before, after] = parts
  // 数值在最后一个冒号之后（前面的「(6)层级」不算）
  const colon = Math.max(before.lastIndexOf('：'), before.lastIndexOf(':'))
  const label = colon >= 0 ? before.slice(0, colon) : ''
  if (colon >= 0) before = before.slice(colon + 1)
  before = before.replace(/\(\d+\)/g, '')
  const a = (before.match(NUM) ?? []).map(Number)
  const b = (after.match(NUM) ?? []).map(Number)
  if (!a.length || !b.length) return 0
  let diff = 0
  if (a.length === b.length) diff = b.reduce((s, x, i) => s + (x - a[i]), 0)
  else diff = b[b.length - 1] - a[a.length - 1]
  if (diff === 0) return 0
  const sign = diff > 0 ? 1 : -1
  return LOWER_IS_BETTER.test(label || line) ? -sign : sign
}

export function noteDirection(note: string): number {
  const buff = (note.match(/加强|增强|提升|提高|上调|强化|归还/g) ?? []).length
  const nerf = (note.match(/削弱|下调|降低|减少|拿掉/g) ?? []).length
  return buff === nerf ? 0 : buff > nerf ? 1 : -1
}

const SECTION_END =
  /^(强化符文|装备|神器|小型改动|错误修复|BUG修复|弈子皮肤|小小英雄|棋盘|系统改动|新增内容|海克斯强化)$/
const CHAMP_SECTION = /^弈子[：:]\s*\d/
const TRAIT_SECTION = /^羁绊$/
const HEADER_ONLY = /^【\s*([^【】]+?)\s*】$/
const HEADER_INLINE = /^【\s*([^【】]+?)\s*】\s*(.+)$/
const NOTE_LINE = /^([^：:【】\s]{1,16})[：:](.{12,})$/

export const normalizePatchName = (s: string) => s.replace(/\s+/g, '')

export function parseTftPatchLines(lines: string[]): TftPatchChange[] {
  const out = new Map<string, TftPatchChange>()
  const notes: { head: string; text: string }[] = []
  let section: 'trait' | 'champion' | null = null
  let current: TftPatchChange | null = null
  let cost: number | undefined

  const open = (name: string, kind: 'trait' | 'champion') => {
    const n = normalizePatchName(name)
    const key = `${kind}:${n}`
    let c = out.get(key)
    if (!c) {
      c = { name: n, kind, dir: 'adjust', lines: [] }
      if (kind === 'champion' && cost) c.cost = cost
      out.set(key, c)
    }
    current = c
    return c
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (TRAIT_SECTION.test(line)) {
      section = 'trait'
      current = null
      continue
    }
    if (CHAMP_SECTION.test(line)) {
      section = 'champion'
      current = null
      cost = Math.min(5, Number(/(\d)/.exec(line)?.[1]) || 0) || undefined
      continue
    }
    if (SECTION_END.test(line)) {
      section = null
      current = null
      continue
    }
    if (!section) continue

    const header = HEADER_ONLY.exec(line)
    if (header) {
      open(header[1], section)
      continue
    }
    const note = NOTE_LINE.exec(line)
    if (note && !ARROW.test(line)) {
      notes.push({ head: note[1], text: note[2] })
      continue
    }
    if (section === 'trait') {
      const inline = HEADER_INLINE.exec(line)
      if (inline) {
        open(inline[1], 'trait').lines.push(inline[2].trim())
        continue
      }
    }
    if (current) (current as TftPatchChange).lines.push(line)
  }

  for (const c of out.values()) {
    const score = c.lines.reduce((s, l) => s + lineDirection(l), 0)
    const note = notes.find((n) => {
      const head = normalizePatchName(n.head)
      const base = c.name.replace(/\(.*\)$/, '')
      return head === c.name || head === base || (base.length >= 2 && head.includes(base))
    })
    if (note) c.note = note.text
    let dir = score > 0 ? 1 : score < 0 ? -1 : 0
    if (dir === 0 && note) dir = noteDirection(note.text)
    if (dir === 0) dir = noteDirection(c.lines.join(' '))
    c.dir = dir > 0 ? 'buff' : dir < 0 ? 'nerf' : 'adjust'
  }
  return [...out.values()].filter((c) => c.lines.length || c.note)
}

const EXTRA_HEAD: Record<string, TftExtraSection> = {
  系统改动: '系统改动',
  强化符文: '强化符文',
  海克斯强化: '强化符文',
  装备: '装备',
  神器: '神器',
  小型改动: '小型改动',
  错误修复: 'BUG修复',
  BUG修复: 'BUG修复'
}
/** 这些行结束「其它」段落（进入羁绊 / 弈子，或公告尾部的皮肤、棋盘、页脚） */
const EXTRA_END =
  /^(羁绊|大型改动|弈子[：:]\s*\d.*|弈子皮肤|小小英雄|棋盘|新增内容|数据加载中.*|更新总览|.*个性化道具)$/

function scoreDir(lines: string[], note?: string): TftPatchDir {
  const score = lines.reduce((s, l) => s + lineDirection(l), 0)
  let dir = score > 0 ? 1 : score < 0 ? -1 : 0
  if (dir === 0 && note) dir = noteDirection(note)
  return dir > 0 ? 'buff' : dir < 0 ? 'nerf' : 'adjust'
}

/**
 * 强化符文 / 装备 / 神器 / 系统 / 小型改动 / BUG 修复 段落：
 * - 「【名字】改动」或单独一行「【名字】」开一个条目，后面没有名字的行接在它下面
 * - 「名字：一大段说明」（没有箭头）是设计师说明，挂到同名条目上
 * - 装备段「适应性头盔双抗加成：30 → 35」这类：冒号前当名字
 * - 系统 / 小型改动 / BUG 修复：每行一条
 */
export function parseTftPatchExtras(lines: string[]): TftPatchExtra[] {
  const out: TftPatchExtra[] = []
  const notes: { section: TftExtraSection; head: string; text: string }[] = []
  let section: TftExtraSection | null = null
  let current: TftPatchExtra | null = null
  /** 当前条目是由一行短标题（如「开场奇遇」「3星4费盖伦」）开的：后面的数值行接在它下面 */
  let titled = false
  const push = (name: string, line: string, isTitle = false) => {
    current = {
      section: section!,
      name: normalizePatchName(name),
      dir: 'adjust',
      lines: line ? [line] : []
    }
    titled = isTitle
    out.push(current)
  }
  const isShortTitle = (line: string) =>
    line.length <= 10 && !/[，。：:！!→>]/.test(line) && !/^[■•·]/.test(line)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (EXTRA_HEAD[line]) {
      section = EXTRA_HEAD[line]
      current = null
      continue
    }
    if (EXTRA_END.test(line)) {
      section = null
      current = null
      continue
    }
    if (!section) continue
    const perLine = section === '系统改动' || section === '小型改动' || section === 'BUG修复'
    const header = HEADER_ONLY.exec(line)
    if (header && !perLine) {
      push(header[1], '')
      continue
    }
    const inline = HEADER_INLINE.exec(line)
    if (inline && !perLine) {
      push(inline[1], inline[2].trim())
      continue
    }
    const note = NOTE_LINE.exec(line)
    if (note && !ARROW.test(line) && !perLine) {
      notes.push({ section, head: note[1], text: note[2] })
      continue
    }
    if (perLine) {
      // 短标题（「开场奇遇」「3星4费盖伦」「双人作战」）当名字：
      // 系统段下一行说明接在它下面，其它段数值行（带箭头 / ■ 开头）接在它下面
      if (section !== 'BUG修复' && isShortTitle(line)) {
        push(line, '', true)
        continue
      }
      const cur = current as TftPatchExtra | null
      if (
        cur &&
        titled &&
        (section === '系统改动' ? !cur.lines.length : ARROW.test(line) || /^[■•·]/.test(line))
      ) {
        cur.lines.push(line.replace(/^[■•·]\s*/, ''))
        continue
      }
      push(/^【([^【】]+)】/.exec(line)?.[1] ?? '', line)
      continue
    }
    if (ARROW.test(line) && !current) {
      const colon = line.search(/[：:]/)
      push(colon > 0 ? line.slice(0, colon) : '', line)
      continue
    }
    if (
      ARROW.test(line) &&
      current &&
      (current as TftPatchExtra).lines.length &&
      /^[^\d(（]{2,}[：:]/.test(line) &&
      ((current as TftPatchExtra).section === '装备' ||
        (current as TftPatchExtra).section === '神器')
    ) {
      // 装备段：新的一件装备（名字在冒号前）
      const colon = line.search(/[：:]/)
      push(line.slice(0, colon), line)
      continue
    }
    if (current) (current as TftPatchExtra).lines.push(line)
    else push('', line)
  }
  for (const e of out) {
    const note = notes.find(
      (n) => n.section === e.section && e.name && normalizePatchName(n.head) === e.name
    )
    if (note) e.note = note.text
    e.dir = e.section === 'BUG修复' ? 'adjust' : scoreDir(e.lines, e.note)
  }
  return out.filter((e) => e.lines.length || e.note)
}

/** 公告里的名字 → 数据里的弈子：先全名，再去掉括号；重名时用括号里的羁绊区分 */
export function matchPatchChampion<T extends { name: string; races?: string; jobs?: string }>(
  patchName: string,
  chess: T[]
): T | null {
  const n = normalizePatchName(patchName)
  const exact = chess.filter((c) => normalizePatchName(c.name) === n)
  if (exact.length) return exact[0]
  const m = /^(.+?)\((.+)\)$/.exec(n)
  if (!m) return null
  const same = chess.filter((c) => normalizePatchName(c.name) === m[1])
  if (same.length <= 1) return same[0] ?? null
  return same.find((c) => `${c.races ?? ''} ${c.jobs ?? ''}`.includes(m[2])) ?? same[0]
}

// ===========================================================================
// 1.6.93：版本内的「不停机更新」热补丁（如「12月21日云顶之弈不停机更新」）
// 正文是「2费弈子」小节 + 「● 【安妮】 护盾值：325/… → 300/…」一行一条，和大版本公告格式不同。

const TFT_HOTFIX_TITLE = /^(\d{1,2})月(\d{1,2})日\s*云顶之弈.*不停机更新/

export interface TftHotfixNotes {
  title: string
  /** 「12月21日」 */
  date: string
  docId: string
  url: string
  publishedAt: string
  changes: TftPatchChange[]
}

/** 云顶热补丁公告，按发布时间从新到旧 */
export function findTftHotfixNotes(items: NewsListItem[]) {
  return items
    .map((item) => ({ item, m: TFT_HOTFIX_TITLE.exec(item.title.trim()) }))
    .filter((x): x is { item: NewsListItem; m: RegExpExecArray } => !!x.m)
    .sort((a, b) => String(b.item.time).localeCompare(String(a.item.time)))
    .map(({ item, m }) => ({ item, date: `${Number(m[1])}月${Number(m[2])}日` }))
}

const HF_CHAMP = /^(?:(\d)费)?弈子(?:[：:]\s*\d费?)?$/
const HF_TRAIT = /^羁绊$/
const HF_END = /^(BUG修复|错误修复|强化符文|海克斯强化|装备|神器|系统改动|小型改动)$/
const HF_ITEM = /^[●•·\-\s]*【([^】]+)】\s*(.+)$/

export function parseTftHotfixLines(lines: string[]): TftPatchChange[] {
  const out = new Map<string, TftPatchChange>()
  let section: 'trait' | 'champion' | null = null
  let cost: number | undefined
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const cs = HF_CHAMP.exec(line)
    if (cs) {
      section = 'champion'
      cost = cs[1] ? Math.min(5, Number(cs[1])) : undefined
      continue
    }
    if (HF_TRAIT.test(line)) {
      section = 'trait'
      cost = undefined
      continue
    }
    if (HF_END.test(line)) {
      section = null
      continue
    }
    if (!section) continue
    const m = HF_ITEM.exec(line)
    // 只收带数值箭头的行（说明段里也有【名字】）
    if (!m || !ARROW.test(m[2])) continue
    const name = normalizePatchName(m[1])
    const key = `${section}:${name}`
    let c = out.get(key)
    if (!c) {
      c = { name, kind: section, dir: 'adjust', lines: [] }
      if (section === 'champion' && cost) c.cost = cost
      out.set(key, c)
    }
    c.lines.push(m[2].trim())
  }
  for (const c of out.values()) {
    const score = c.lines.reduce((s, l) => s + lineDirection(l), 0)
    c.dir = score > 0 ? 'buff' : score < 0 ? 'nerf' : 'adjust'
  }
  return [...out.values()]
}

/** 把热补丁并进大版本的改动：同一个弈子 / 羁绊追加「热补丁」行，方向以热补丁为准（相反则记调整） */
export function mergeTftHotfixes(
  changes: TftPatchChange[],
  hotfixes: Pick<TftHotfixNotes, 'date' | 'changes'>[]
): TftPatchChange[] {
  const out = changes.map((c) => ({ ...c, lines: [...c.lines] }))
  // 旧的先并，新的后并
  for (const hf of [...hotfixes].reverse()) {
    for (const h of hf.changes) {
      const tagged = h.lines.map((l) => `热补丁 ${hf.date}：${l}`)
      const cur = out.find((c) => c.kind === h.kind && c.name === h.name)
      if (!cur) {
        out.push({ ...h, lines: tagged })
        continue
      }
      cur.lines.push(...tagged)
      if (cur.dir === 'adjust') cur.dir = h.dir
      else if (h.dir !== 'adjust' && h.dir !== cur.dir) cur.dir = 'adjust'
    }
  }
  return out
}
