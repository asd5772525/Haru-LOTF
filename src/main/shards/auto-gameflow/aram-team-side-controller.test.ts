import { makeAutoObservable, reaction } from 'mobx'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AutoGameflowAramTeamSideController, alreadySentTeamSide } from './aram-team-side-controller'
import type { AutoGameflowMainContext } from './context'

vi.mock('@main/i18n', () => ({ i18next: { t: (k: string) => k } }))

// LeagueAkari a690ccc：自己在第一个格子（localPlayerCellId 0）时以前被当成「没有」，不发阵营提示
function setup(cellId: number | undefined, team = 1, visible = false, history: any[] = []) {
  const disposers: (() => void)[] = []
  const chatSend = vi.fn().mockResolvedValue(undefined)
  const getMessages = vi.fn().mockResolvedValue({ data: history })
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
      api: { chat: { chatSend, getMessages } }
    },
    logger: { warn: vi.fn(), info: vi.fn() },
    mobxUtils: {
      reaction: (e: any, f: any, o: any) => {
        const d = reaction(e, f, o)
        disposers.push(d)
        return d
      }
    },
    settings: makeAutoObservable({
      autoSendARAMTeamSideEnabled: true,
      autoSendARAMTeamSideVisibleToTeam: visible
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

describe('1.6.56 队友也开 Haru 时不重复发阵营提示', () => {
  it('alreadySentTeamSide 只认普通聊天里的同样文字', () => {
    expect(alreadySentTeamSide([{ body: 'x aram-team-side-1', type: 'groupchat' }], 'aram-team-side-1')).toBe(true)
    expect(alreadySentTeamSide([{ body: '[助手] aram-team-side-1', type: 'celebration' }], 'aram-team-side-1')).toBe(false)
    expect(alreadySentTeamSide([], 'aram-team-side-1')).toBe(false)
    expect(alreadySentTeamSide(null, 'aram-team-side-1')).toBe(false)
  })

  it('发给队友：聊天里已经有人发过就不发', async () => {
    vi.useFakeTimers()
    const h = setup(0, 1, true, [{ body: 'auto-gameflow-main.aram-team-side-1', type: 'groupchat' }])
    cleanups.push(h.dispose)
    expect(h.chatSend).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.chatSend).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('发给队友：没人发过，随机等待后发一次', async () => {
    vi.useFakeTimers()
    const h = setup(0, 1, true, [])
    cleanups.push(h.dispose)
    await vi.advanceTimersByTimeAsync(3000)
    expect(h.chatSend).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})
