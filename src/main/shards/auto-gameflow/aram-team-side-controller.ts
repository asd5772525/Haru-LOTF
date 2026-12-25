import { i18next } from '@main/i18n'
import { comparer, computed } from 'mobx'

import type { AutoGameflowMainContext } from './context'

export const TEAM_SIDE_MIN_DELAY_MS = 600
export const TEAM_SIDE_JITTER_MS = 1800

/** 聊天记录里是否已有人发过同样的阵营提示（只看普通聊天消息） */
export function alreadySentTeamSide(
  messages: { body?: string; type?: string }[] | null | undefined,
  text: string
): boolean {
  if (!messages || !text) return false
  return messages.some((m) => m.type !== 'celebration' && typeof m.body === 'string' && m.body.includes(text))
}

export class AutoGameflowAramTeamSideController {
  constructor(private readonly _context: AutoGameflowMainContext) {}

  watch() {
    const { leagueClient, logger, mobxUtils, settings } = this._context

    // 仅仅支持大乱斗和海克斯大乱斗
    const isAramLikeMode = computed(() => {
      if (!leagueClient.data.gameflow.session || !leagueClient.data.champSelect.session) {
        return false
      }

      return (
        leagueClient.data.champSelect.session.benchEnabled &&
        (leagueClient.data.gameflow.session.map.gameMode === 'ARAM' ||
          leagueClient.data.gameflow.session.map.gameMode === 'KIWI')
      )
    })

    // 这里的 team 字段只有 1 和 2
    // 题外话：teamId 则是 100 和 200
    const localPlayerTeam = computed(() => {
      const localPlayerCellId = leagueClient.data.champSelect.session?.localPlayerCellId
      const myTeam = leagueClient.data.champSelect.session?.myTeam

      // localPlayerCellId 可以是 0（第一个格子），不能用真值判断（LeagueAkari a690ccc）
      if (!myTeam || localPlayerCellId === undefined || localPlayerCellId === null) {
        return null
      }

      return myTeam.find((player) => player.cellId === localPlayerCellId)?.team ?? null
    })

    mobxUtils.reaction(
      () =>
        [
          leagueClient.data.chat.conversations.championSelect?.id,
          isAramLikeMode.get(),
          localPlayerTeam.get(),
          settings.autoSendARAMTeamSideEnabled
        ] as const,
      ([conversationId, isAramLike, team, enabled]) => {
        if (!enabled) {
          return
        }

        if (!conversationId) {
          return
        }

        if (!team) {
          return
        }

        if (team !== 1 && team !== 2) {
          logger.warn(`Invalid team: ${team}, ignoring`)

          return
        }

        if (!isAramLike) {
          return
        }

        // 这些模式, ARAM / 海克斯大乱斗 等，使用 AllRandomPickStrategy 模式，需告知所属方
        const isTw2 = leagueClient.state.auth?.region === 'TW2'
        const key = isTw2
          ? `auto-gameflow-main.aram-team-side-${team}-tw`
          : `auto-gameflow-main.aram-team-side-${team}`

        const text = i18next.t(key)
        const send = () =>
          leagueClient.api.chat
            .chatSend(
              conversationId,
              `${settings.autoSendARAMTeamSideVisibleToTeam ? '' : '[助手] '}${text}`,
              settings.autoSendARAMTeamSideVisibleToTeam ? undefined : 'celebration'
            )
            .catch((error) => {
              logger.warn(`Failed to send ARAM team side`, error)
            })

        // 只自己可见：直接发
        if (!settings.autoSendARAMTeamSideVisibleToTeam) {
          send()
          return
        }

        // 1.6.56：发给队友时，队友可能也开着 Haru——随机等 0.6–2.4 秒，聊天里已经有人发过同样的提示就不再发
        const delay = TEAM_SIDE_MIN_DELAY_MS + Math.floor(Math.random() * TEAM_SIDE_JITTER_MS)
        setTimeout(async () => {
          if (leagueClient.data.chat.conversations.championSelect?.id !== conversationId) return
          try {
            const { data } = await leagueClient.api.chat.getMessages(conversationId)
            if (alreadySentTeamSide(data, text)) {
              logger.info('Teammate already sent ARAM team side, skip')
              return
            }
          } catch {
            // 读不到就照常发
          }
          send()
        }, delay)
      },
      { equals: comparer.shallow, fireImmediately: true }
    )
  }
}
