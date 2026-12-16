/**
 * 大乱斗 / 海克斯大乱斗：英雄确定后自动换上符文页和召唤师技能。
 *
 * 数据来源：掌盟海克斯大乱斗接口（fuwen_hero_rank）只有出装 / 强化 / 加点，没有符文和召唤师技能，
 * 所以符文和技能用同一个页面已加载的 OP.GG 大乱斗推荐（第一套）。
 *
 * 规则：
 * - 同一局里换英雄（替补席 / 重随）会跟着换；
 * - 只要用户在自动应用之后手动改过技能（或符文页），这一局就不再动那一项；
 * - 符文只写自己的「[Haru]」页：有就覆盖，没有且还能新建才新建，绝不覆盖用户自己的页。
 */
import { useLocalStorage } from '@vueuse/core'

export const aramAutoLoadoutEnabled = useLocalStorage('haru-aram-auto-loadout-v1', true)

export const HARU_RUNE_PAGE_PREFIX = '[Haru]'

export interface AutoLoadoutMemo {
  session: string | number | null
  /** 上次自动设的技能（顺序无关） */
  spells: number[] | null
  spellsLocked: boolean
  /** 上次自动设的符文页 id 和符文 */
  runePageId: number | null
  runeSig: string | null
  runesLocked: boolean
  /** 已为这些英雄应用过（同英雄重复触发不再做） */
  applied: number[]
}

export function newMemo(session: string | number | null): AutoLoadoutMemo {
  return {
    session,
    spells: null,
    spellsLocked: false,
    runePageId: null,
    runeSig: null,
    runesLocked: false,
    applied: []
  }
}

export const sameSet = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',')

/** 当前技能和上次自动设的不一样 → 用户手动改过 */
export function spellsChangedByUser(memo: AutoLoadoutMemo, current: number[]) {
  return !!memo.spells && !sameSet(memo.spells, current)
}

export const runeSignature = (ids: number[]) => ids.join(',')

/** 当前符文页不是自动设的那页，或那页的符文被改过 → 用户手动改过 */
export function runesChangedByUser(
  memo: AutoLoadoutMemo,
  current: { id: number; selectedPerkIds: number[] } | null
) {
  if (memo.runePageId == null) return false
  if (!current) return true
  return current.id !== memo.runePageId || runeSignature(current.selectedPerkIds) !== memo.runeSig
}

export function runePageName(championName: string) {
  return `${HARU_RUNE_PAGE_PREFIX} ${championName} 大乱斗`
}
