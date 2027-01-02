/**
 * 1.6.110：指挥台「选择模式」（没有房间时，把房间工具的模式列表内置进城邦）。
 * 这里只放纯函数：什么时候显示、默认哪一组、一组最多摆几块。
 */
import type { HubMode } from './hub-tft'

export type PickerGroupKey = 'aram' | 'sr' | 'tft' | 'other'

/** 四个分组（和房间工具 groupLobbyQueues 的 key 对上） */
export const PICKER_GROUPS: { key: PickerGroupKey; label: string }[] = [
  { key: 'aram', label: '大乱斗' },
  { key: 'sr', label: '召唤师峡谷' },
  { key: 'tft', label: '云顶之弈' },
  { key: 'other', label: '轮换' }
]

/** 核心两侧最多摆几块（左右各 3）；再多就只摆 5 块 + 「更多」去房间工具 */
export const PICKER_MAX = 6

export interface PickerVisibleInput {
  /** 英雄联盟客户端连着 */
  connected: boolean
  /** 英雄联盟客户端阶段 */
  phase: string | null | undefined
  /** 英雄联盟客户端里有房间（含自定义） */
  hasLobby: boolean
  /** 云顶客户端状态（开着时） */
  tft?: { active: boolean; lobbyState?: string | null; readyPending?: boolean } | null
}

/**
 * 什么时候在核心两侧摆模式：英雄联盟连着、在主界面（None）、没有房间，
 * 云顶那边也没在小队 / 排队 / 对局 / 确认框里（云顶主界面 Frontend 算空闲）。
 */
export function hubPickerVisible(i: PickerVisibleInput): boolean {
  if (!i.connected || i.hasLobby) return false
  if ((i.phase || 'None') !== 'None') return false
  const t = i.tft
  if (t?.active && (t.readyPending || (t.lobbyState && t.lobbyState !== 'Frontend'))) return false
  return true
}

/** 记住的分组（每种指挥台模式各记一个） */
export type PickerSaved = Partial<Record<HubMode, string>>

/**
 * 当前分组：这种指挥台模式上次选的（还在、有模式）→ 否则默认：大乱斗指挥台 = 大乱斗，云顶指挥台 = 云顶之弈。
 * 默认组没有开放的模式也照样选它（画一句提示），不偷偷换组。
 */
export function pickerGroupOf(
  mode: HubMode,
  saved: PickerSaved | null | undefined,
  available: readonly string[]
): PickerGroupKey {
  const s = saved?.[mode]
  if (s && available.includes(s) && PICKER_GROUPS.some((g) => g.key === s))
    return s as PickerGroupKey
  return mode === 'tft' ? 'tft' : 'aram'
}

/** 摆法：左边 ceil(n/2) 块、右边其余；超过 PICKER_MAX 时最后一块换成「更多」 */
export function pickerLayout<T>(items: readonly T[]): {
  left: T[]
  right: T[]
  more: boolean
} {
  const more = items.length > PICKER_MAX
  const shown = more ? items.slice(0, PICKER_MAX - 1) : items.slice()
  const n = shown.length + (more ? 1 : 0)
  const nl = Math.ceil(n / 2)
  return { left: shown.slice(0, nl), right: shown.slice(nl), more }
}

/**
 * 铭牌上的短名（全名放悬停提示）：铭牌只有六七个字宽，单行省略前先把常见的长名缩一下。
 * 排位赛 单排/双排 → 单双排位；排位赛 灵活组排 → 灵活排位；云顶之弈（匹配）→ 云顶匹配。
 */
export function pickerShortName(name: string): string {
  const n = (name || '').trim()
  if (/排位/.test(n) && /单排|双排|单\/双/.test(n)) return '单双排位'
  if (/排位/.test(n) && /灵活/.test(n)) return '灵活排位'
  const m = /^云顶之弈\s*[（(]\s*(.+?)\s*[)）]$/.exec(n)
  if (m) return `云顶${m[1]}`
  return n
}
