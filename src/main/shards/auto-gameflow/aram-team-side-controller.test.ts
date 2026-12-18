import { makeAutoObservable, reaction } from 'mobx'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AutoGameflowAramTeamSideController } from './aram-team-side-controller'
import type { AutoGameflowMainContext } from './context'

vi.mock('@main/i18n', () => ({ i18next: { t: (k: string) => k } }))

// LeagueAkari a690ccc：自己在第一个格子（localPlayerCellId 0）时以前被当成「没有」，不发阵营提示
function setup(cellId: number | undefined, team = 1) {
  const disposers: (() => void)[] = []
  const chatSend = vi.fn().mockResolvedValue(undefined)
  const context = {
    leagueClient: {
      data: makeAutoObservable({
        gameflow: { session: { map: { gameMode: 'ARAM' } } },
        champSelect: {
          session: {
            benchEnabled: true,
            localPlayerCellId: cellId,
            myTeam: [
              { cellId: 0, team },
              { cellId: 1, team }
            ]
          }
        },
        chat: { conversations: { championSelect: { id: 'cs-1' } } }
      }),
      state: { auth: { region: 'TENCENT' } },
      api: { chat: { chatSend } }
    },
    logger: { warn: vi.fn() },
    mobxUtils: {
      reaction: (e: any, f: any, o: any) => {
        const d = reaction(e, f, o)
        disposers.push(d)
        return d
      }
    },
    settings: makeAutoObservable({
      autoSendARAMTeamSideEnabled: true,
      autoSendARAMTeamSideVisibleToTeam: false
    })
  } as unknown as AutoGameflowMainContext
  new AutoGameflowAramTeamSideController(context).watch()
  return { chatSend, dispose: () => disposers.forEach((d) => d()) }
}

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

describe('ARAM 阵营提示', () => {
  it('localPlayerCellId 为 0 也发送', () => {
    const h = setup(0, 2)
    cleanups.push(h.dispose)
    expect(h.chatSend).toHaveBeenCalledTimes(1)
    expect(h.chatSend.mock.calls[0][1]).toContain('aram-team-side-2')
  })

  it('没有 localPlayerCellId 时不发送', () => {
    const h = setup(undefined)
    cleanups.push(h.dispose)
    expect(h.chatSend).not.toHaveBeenCalled()
  })
})
