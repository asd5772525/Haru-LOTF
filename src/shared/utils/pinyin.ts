/**
 * 拼音首字母模糊搜索（1.6.42 强化榜）。不依赖 npm 包：
 * - 已知名字（强化 / 棋子 / 羁绊 / 装备）用离线生成的词组读音表（tft-name-initials.ts，含多音字备选）；
 * - 其它名字按 GB2312 单字首字母表（pinyin-table.ts）现算；表外的生僻字原样跳过。
 */
import { TFT_NAME_INITIALS } from '../tft/tft-name-initials'
import { PINYIN_INITIAL_GROUPS } from './pinyin-table'

let charMap: Map<string, string> | null = null
function table() {
  if (!charMap) {
    charMap = new Map()
    for (const [letter, chars] of Object.entries(PINYIN_INITIAL_GROUPS)) {
      for (const ch of chars) if (!charMap.has(ch)) charMap.set(ch, letter)
    }
  }
  return charMap
}

/** 单字首字母；字母数字原样（小写），其它符号返回空串 */
export function charInitial(ch: string): string {
  if (/[a-zA-Z0-9]/.test(ch)) return ch.toLowerCase()
  return table().get(ch) ?? ''
}

/** 名字的首字母串（可能有多个读音），如「高级贷款」→ ["gjdk", "gjdx"] */
export function initialsOf(name: string): string[] {
  const known = TFT_NAME_INITIALS[name]
  if (known?.length) return known
  let s = ''
  for (const ch of name) s += charInitial(ch)
  return [s]
}

const CJK = /[\u3400-\u9fff]/

/**
 * 模糊匹配，返回分数（越大越好），不匹配返回 -1。
 * - 含汉字：按子串（忽略空格），开头匹配分更高；
 * - 纯字母数字：先比首字母串（开头 > 包含 > 子序列），再比名字里的英文（K/DA）。
 */
export function fuzzyScore(name: string, query: string): number {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return 0
  const plain = name.toLowerCase().replace(/\s+/g, '')
  if (CJK.test(q)) {
    const i = plain.indexOf(q)
    if (i === 0) return 100
    if (i > 0) return 80 - Math.min(i, 20)
    // 汉字 + 字母混输（如「金z」）：逐字比，字母按首字母
    let j = 0
    for (const ch of plain) {
      if (j >= q.length) break
      const want = q[j]
      if (ch === want || (!CJK.test(want) && charInitial(ch) === want)) j++
    }
    return j === q.length ? 40 : -1
  }
  let best = -1
  for (const ini of initialsOf(name)) {
    if (ini.startsWith(q)) best = Math.max(best, 90 + (ini.length === q.length ? 5 : 0))
    else if (ini.includes(q)) best = Math.max(best, 70 - Math.min(ini.indexOf(q), 20))
    else if (isSubsequence(q, ini)) best = Math.max(best, 30)
  }
  if (best < 0 && plain.includes(q)) best = 60
  return best
}

function isSubsequence(q: string, s: string) {
  let i = 0
  for (const ch of s) if (ch === q[i]) i++
  return i === q.length
}

/** 过滤并按分数排序（同分保持原顺序） */
export function fuzzyFilter<T>(items: T[], query: string, nameOf: (x: T) => string): T[] {
  if (!query.trim()) return items
  return items
    .map((x, i) => ({ x, i, s: fuzzyScore(nameOf(x), query) }))
    .filter((r) => r.s >= 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((r) => r.x)
}
