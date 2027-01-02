import { describe, expect, it } from 'vitest'

import { type CoreInput, coreActionOf, tftReadyPending } from './core-action'

const base: CoreInput = {
  connected: true,
  phase: 'None',
  mode: { label: '海克斯大乱斗' },
  verb: '敲敲蘑菇'
}
const at = (over: Partial<CoreInput>) => coreActionOf({ ...base, ...over })

describe('coreActionOf（1.6.97 核心状态机）', () => {
  it('待命：用上次的模式建房并开始匹配', () => {
    const a = at({})
    expect(a.action).toBe('create-and-start')
    expect(a.mode).toBe('海克斯大乱斗')
    expect(a.status).toBe('敲敲蘑菇 · 开始匹配')
  })

  it('房间：房主可开始；非房主、自定义、受罚都不可点', () => {
    expect(at({ phase: 'Lobby', lobby: { isCustom: false, isLeader: true } }).action).toBe('start')
    const wait = at({ phase: 'Lobby', lobby: { isCustom: false, isLeader: false } })
    expect(wait.action).toBeNull()
    expect(wait.status).toBe('等待房主开始')
    const custom = at({
      phase: 'Lobby',
      lobby: { isCustom: true, isLeader: true, customName: '练习房' }
    })
    expect(custom.action).toBeNull()
    expect(custom.mode).toBe('练习房')
    const pen = at({ phase: 'Lobby', lobby: { isCustom: false, isLeader: true }, penaltyLeft: 133 })
    expect(pen.action).toBeNull()
    expect(pen.status).toBe('排队限制 · 剩 2:13')
  })

  it('匹配中：可取消，进度 = 已排 / 预计', () => {
    const a = at({ phase: 'Matchmaking', search: { timeInQueue: 30, estimatedQueueTime: 120 } })
    expect(a.action).toBe('cancel')
    expect(a.visual).toBe('queue')
    expect(a.progress).toBeCloseTo(0.25)
    expect(a.status).toContain('0:30')
  })

  it('确认框：显示自动接受倒计时，点了立即接受；已接受不可点', () => {
    const a = at({
      phase: 'ReadyCheck',
      readyCheck: { accepted: false, autoAcceptIn: 3.2, autoAcceptTotal: 4 }
    })
    expect(a.action).toBe('accept')
    expect(a.label).toBe('立即接受')
    expect(a.status).toContain('3.2 秒后自动接受')
    expect(a.progress).toBeCloseTo(0.2)
    const done = at({ phase: 'ReadyCheck', readyCheck: { accepted: true, autoAcceptIn: null } })
    expect(done.action).toBeNull()
  })

  it('选人 / 对局中：不可点，和待命外观区分', () => {
    const cs = at({ phase: 'ChampSelect', champName: '提莫' })
    expect(cs.action).toBeNull()
    expect(cs.visual).toBe('game')
    expect(cs.status).toBe('提莫 · 选人中')
    expect(at({ phase: 'InProgress' }).action).toBeNull()
  })

  it('结算给「再来一局」，重连给「重新连接」', () => {
    expect(at({ phase: 'EndOfGame' }).action).toBe('play-again')
    expect(at({ phase: 'PreEndOfGame' }).action).toBe('play-again')
    expect(at({ phase: 'WaitingForStats' }).action).toBeNull()
    expect(at({ phase: 'Reconnect' }).action).toBe('reconnect')
  })

  it('处理中不可点', () => {
    expect(at({ busy: true, phase: 'Lobby' }).action).toBeNull()
  })

  it('两个客户端都没开：未连接', () => {
    const a = at({ connected: false, tft: null })
    expect(a.visual).toBe('off')
    expect(a.status).toBe('未连接客户端')
  })
})

describe('只开云顶客户端（1.6.97）', () => {
  const tft = (o: Partial<NonNullable<CoreInput['tft']>> = {}) => ({
    active: true,
    lobbyState: 'Frontend',
    readyPending: false,
    sessionReady: true,
    autoAcceptOn: true,
    ...o
  })
  it('核心不显示未连接；待命时点核心去云顶阵容', () => {
    const a = at({ connected: false, tft: tft() })
    expect(a.visual).not.toBe('off')
    expect(a.action).toBe('go-tft')
    expect(a.status).toContain('云顶')
  })
  it('有确认框且会话备好：点核心接受；会话没备好不可点', () => {
    expect(at({ connected: false, tft: tft({ readyPending: true }) }).action).toBe('tft-accept')
    const b = at({ connected: false, tft: tft({ readyPending: true, sessionReady: false }) })
    expect(b.action).toBeNull()
    expect(b.status).toContain('需开着英雄联盟客户端')
  })
  it('匹配中 / 对局中不可点', () => {
    expect(at({ connected: false, tft: tft({ lobbyState: 'Matchmaking' }) }).action).toBeNull()
    expect(at({ connected: false, tft: tft({ lobbyState: 'InGame' }) }).visual).toBe('game')
  })
  it('英雄联盟在主界面、云顶在打：显示云顶；云顶在主界面时照常用英雄联盟的待命', () => {
    expect(at({ tft: tft({ lobbyState: 'InGame' }) }).kind).toBe('tft-game')
    expect(at({ tft: tft() }).kind).toBe('idle')
  })
})

describe('tftReadyPending', () => {
  it('12 秒内看到确认框、还没接上 = 等接受', () => {
    expect(tftReadyPending({ lastReadyCheckAt: 1000 }, 5000)).toBe(true)
    expect(tftReadyPending({ lastReadyCheckAt: 1000 }, 20_000)).toBe(false)
    expect(
      tftReadyPending(
        { lastReadyCheckAt: 1000, lastAcceptAt: 1200, lastAcceptResult: 'ok 204' },
        2000
      )
    ).toBe(false)
    expect(
      tftReadyPending(
        { lastReadyCheckAt: 1000, lastAcceptAt: 1200, lastAcceptResult: 'fail 401' },
        2000
      )
    ).toBe(true)
    expect(tftReadyPending(null, 0)).toBe(false)
  })
})

describe('1.6.110 选择模式 / 大乱斗房间让给云顶', () => {
  const tftFront = {
    active: true,
    lobbyState: 'Frontend',
    readyPending: false,
    sessionReady: true,
    autoAcceptOn: false
  }
  it('没有房间、两侧摆着模式：核心 = 选择模式，点了只把焦点放过去', () => {
    const a = at({ picking: true })
    expect(a.kind).toBe('pick')
    expect(a.action).toBe('pick')
    expect(a.mode).toBe('选择模式')
  })
  it('picking 只在主界面生效：有房间时照旧开始匹配', () => {
    const a = at({ picking: true, phase: 'Lobby', lobby: { isCustom: false, isLeader: true } })
    expect(a.action).toBe('start')
  })
  it('大乱斗房间挂着、指挥台已切到云顶：核心显示云顶', () => {
    const a = at({
      phase: 'Lobby',
      lobby: { isCustom: false, isLeader: true },
      lobbyYieldsToTft: true,
      tft: tftFront
    })
    expect(a.kind).toBe('tft-idle')
    expect(a.mode).toBe('云顶之弈')
    // 没让给云顶时照旧
    expect(
      at({ phase: 'Lobby', lobby: { isCustom: false, isLeader: true }, tft: tftFront }).action
    ).toBe('start')
  })
})
