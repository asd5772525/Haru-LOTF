/**
 * 1.6.63 顶栏命令栏：纯匹配逻辑（不碰 Vue），方便测试。
 * 每条命令有标题和关键词（拼音、简称、别名），输入任意一段即可命中。
 */

export type CommandGroup = '跳转' | '开关' | '操作' | '英雄' | '召唤师'

export interface CommandItem {
  id: string
  group: CommandGroup
  title: string
  /** 右侧小字：当前状态 / 说明 */
  hint?: string
  /** 额外的匹配词，逗号或空格分隔 */
  keywords?: string
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/**
 * 打分：标题开头命中 > 标题包含 > 关键词开头 > 关键词包含；0 = 不匹配。
 * 空输入时只给非「英雄」的命令（英雄 170 个，不搜不列）。
 */
export function scoreCommand(item: CommandItem, query: string): number {
  const q = norm(query)
  if (!q) return item.group === '英雄' ? 0 : 1
  const title = norm(item.title)
  if (title.startsWith(q)) return 100 - Math.min(title.length - q.length, 50)
  if (title.includes(q)) return 60
  const kws = (item.keywords ?? '')
    .split(/[,，\s]+/)
    .map(norm)
    .filter(Boolean)
  if (kws.some((k) => k.startsWith(q))) return 40
  if (kws.some((k) => k.includes(q))) return 20
  return 0
}

const GROUP_ORDER: CommandGroup[] = ['召唤师', '英雄', '开关', '操作', '跳转']

export function filterCommands(items: readonly CommandItem[], query: string, limit = 9) {
  return items
    .map((item, i) => ({ item, i, s: scoreCommand(item, query) }))
    .filter((x) => x.s > 0)
    .sort(
      (a, b) =>
        b.s - a.s ||
        GROUP_ORDER.indexOf(a.item.group) - GROUP_ORDER.indexOf(b.item.group) ||
        a.i - b.i
    )
    .slice(0, limit)
    .map((x) => x.item)
}

/** 「名字#编号」才当成召唤师搜索 */
export function asSummonerQuery(query: string): string | null {
  const q = query.trim()
  const i = q.indexOf('#')
  if (i <= 0 || i === q.length - 1) return null
  return q
}

/** 快捷键字符串：Ctrl+K / Alt+Space / Ctrl+Shift+F；空串 = 不用快捷键 */
export function matchHotkey(
  hotkey: string,
  e: { key: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }
): boolean {
  const parts = hotkey
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
  if (!parts.length) return false
  const key = parts[parts.length - 1]
  const mods = new Set(parts.slice(0, -1))
  const k = e.key.toLowerCase() === ' ' ? 'space' : e.key.toLowerCase()
  return (
    k === key &&
    e.ctrlKey === mods.has('ctrl') &&
    e.altKey === mods.has('alt') &&
    e.shiftKey === mods.has('shift') &&
    e.metaKey === (mods.has('meta') || mods.has('win'))
  )
}

/** 把按键事件转成快捷键字符串（设置里录入用）；只按了修饰键时返回 null */
export function hotkeyFromEvent(e: {
  key: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
}): string | null {
  if (['control', 'alt', 'shift', 'meta'].includes(e.key.toLowerCase())) return null
  const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k]
    .filter(Boolean)
    .join('+')
}
