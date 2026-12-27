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
    .filter(
      (a) => a && a.actorCellId === session.localPlayerCellId && a.type === 'pick' && a.championId
    )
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
export function csOnManualTab(
  state: CsViewState,
  tab: CsTab,
  championId: number | null
): CsViewState {
  return { tab, manualFor: tab === 'pick' ? championId || null : state.manualFor }
}

/**
 * 1.6.44：选人结束进入对局后，大乱斗页停在「英雄出装」显示本局英雄。
 *
 * 1.6.43 及以前的问题：大乱斗页的选人面板只在 gameflow 阶段 = ChampSelect 时显示，
 * 一进入 GameStart / InProgress，模板就切回普通页（胜率榜 / 英雄出装两个页签），
 * 而普通页的页签默认是「胜率榜」—— 选人时自动切到的「英雄出装」就这样被换掉了，看起来像跳走了。
 * （出装数据本身还在：opgg 上下文里的英雄和数据离开选人时不会清。）
 * 现在：进入对局阶段（GameStart / InProgress / Reconnect）时，普通页切到「英雄出装」，英雄用
 *   1) gameflow session 里自己的英雄（playerChampionSelections / teamOne / teamTwo，换英雄 / 重随后的最终结果），
 *   2) 没有的话用选人时记下的最后一个英雄（同一局才用）。
 * 每局每个英雄只切一次：对局中用户自己点回「胜率榜」不会被拉回；对局结束后不再干预。
 */
export const IN_GAME_PHASES = new Set(['GameStart', 'InProgress', 'Reconnect'])

export interface GameflowGameDataLike {
  gameId?: number | null
  playerChampionSelections?:
    { championId: number; puuid?: string; summonerInternalName?: string }[] | null
  teamOne?: { championId: number; puuid?: string; summonerId?: number }[] | null
  teamTwo?: { championId: number; puuid?: string; summonerId?: number }[] | null
}

/** 对局阶段从 gameflow session 取自己的英雄；找不到返回 null */
export function gameflowMyChampionId(
  gameData: GameflowGameDataLike | null | undefined,
  me: { puuid?: string | null; summonerId?: number | null } | null | undefined
): number | null {
  if (!gameData || !me) return null
  const valid = (id: unknown): id is number => typeof id === 'number' && id > 0
  if (me.puuid) {
    const sel = (gameData.playerChampionSelections ?? []).find((p) => p && p.puuid === me.puuid)
    if (sel && valid(sel.championId)) return sel.championId
  }
  const team = [...(gameData.teamOne ?? []), ...(gameData.teamTwo ?? [])]
  const self = team.find(
    (p) =>
      p && ((me.puuid && p.puuid === me.puuid) || (me.summonerId && p.summonerId === me.summonerId))
  )
  return self && valid(self.championId) ? self.championId : null
}

export interface LastCsChampion {
  championId: number
  gameId: number | null
}

/** 选人里记下最后一个英雄（没英雄就保留原来的） */
export function rememberCsChampion(
  last: LastCsChampion | null,
  championId: number | null | undefined,
  gameId: number | null | undefined
): LastCsChampion | null {
  if (!championId || championId <= 0) return last
  return { championId, gameId: gameId || null }
}

/**
 * 现在该不该把大乱斗页停在「英雄出装」、显示哪个英雄；null = 不干预。
 * - 只在对局阶段（IN_GAME_PHASES）且是大乱斗页接管的模式（buildMode）；
 * - gameflow 里的本局英雄优先；没有就用选人记下的（gameId 对得上，或任一方不知道 gameId）。
 */
export function inGameBuildChampion(opts: {
  phase: string | null | undefined
  buildMode: boolean
  gameId: number | null | undefined
  gameflowChampionId: number | null | undefined
  last: LastCsChampion | null
}): number | null {
  if (!opts.buildMode || !IN_GAME_PHASES.has(opts.phase ?? '')) return null
  if (opts.gameflowChampionId && opts.gameflowChampionId > 0) return opts.gameflowChampionId
  const last = opts.last
  if (!last) return null
  if (last.gameId && opts.gameId && last.gameId !== opts.gameId) return null
  return last.championId
}

/** 每局每个英雄只切一次的键 */
export const inGameHoldKey = (gameId: number | null | undefined, championId: number) =>
  `${gameId ?? ''}|${championId}`
