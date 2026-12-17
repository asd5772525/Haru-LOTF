/**
 * 1.6.38：大乱斗 / 海克斯大乱斗选人 → 「英雄出装 · 海克斯搭配」自动切换的纯逻辑。
 *
 * 1.6.37 及以前的问题（见 CHANGELOG 1.6.38）：
 * - 选人页用 /lol-champ-select/v1/current-champion（只靠推送事件更新，Delete 事件会把值置成 undefined），
 *   出装区用 session.actions 里「pick」动作的英雄优先 —— 替补席换英雄 / 重随后 actions 里还是旧英雄，
 *   两边对不上，出装区一直等「数据和当前英雄对上」，看起来就是没切过去 / 一直加载；
 * - 出装区换英雄时先把 championId 改成新英雄再加载，加载函数据此判断「没换英雄」，不清上一个英雄的出装，
 *   新英雄的数据回来之前显示的是上一个英雄的出装和海克斯。
 * 现在两处都用 myChampSelectChampionId：自己在 myTeam 里的 championId 优先（换英雄 / 重随后立刻更新），
 * 其次 current-champion，最后才看 pick 动作。
 */

export interface CsActionLike {
  actorCellId: number
  type: string
  championId: number
  completed?: boolean
}

export interface CsSessionLike {
  localPlayerCellId: number
  myTeam: { cellId: number; championId: number }[]
  actions?: CsActionLike[][] | null
}

export function myChampSelectChampionId(
  session: CsSessionLike | null | undefined,
  currentChampion?: number | null
): number | null {
  if (!session) return currentChampion || null
  const self = session.myTeam?.find((p) => p.cellId === session.localPlayerCellId)
  if (self?.championId) return self.championId
  if (currentChampion) return currentChampion
  const picks = (session.actions ?? [])
    .flat()
    .filter((a) => a && a.actorCellId === session.localPlayerCellId && a.type === 'pick' && a.championId)
  return picks.length ? picks[picks.length - 1].championId : null
}

export type CsTab = 'pick' | 'build'

export interface CsViewState {
  tab: CsTab
  /** 用户对这个英雄手动点回了「选人」：这个英雄不再自动切 */
  manualFor: number | null
}

export const CS_JUMP_DELAY_MS = 1200

export function initialCsView(): CsViewState {
  return { tab: 'pick', manualFor: null }
}

/**
 * 选人状态或我的英雄变了：返回新状态，和要不要（延时后）切到出装。
 * - 离开选人：回到「选人」页签、清掉手动标记；
 * - 没英雄：不动；
 * - 已经在出装页：留在出装页（出装区自己跟着换英雄）；
 * - 用户对这个英雄手动回过「选人」：不切；
 * - 否则：延时 CS_JUMP_DELAY_MS 后切到出装（延时到了英雄还是它才切）。
 */
export function csOnChampion(
  state: CsViewState,
  inChampSelect: boolean,
  championId: number | null
): { state: CsViewState; jump: boolean } {
  if (!inChampSelect) return { state: initialCsView(), jump: false }
  if (!championId) return { state, jump: false }
  if (state.tab === 'build') return { state, jump: false }
  if (state.manualFor === championId) return { state, jump: false }
  return { state, jump: true }
}

/** 用户点页签 */
export function csOnManualTab(state: CsViewState, tab: CsTab, championId: number | null): CsViewState {
  return { tab, manualFor: tab === 'pick' ? championId || null : state.manualFor }
}
