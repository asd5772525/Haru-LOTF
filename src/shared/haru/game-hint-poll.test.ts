import { describe, expect, it } from 'vitest'

import {
  HINT_POLL_DEAD_MS,
  deadPollDelay,
  gameProcessLikelyRunning,
  hintFeatureEnabled,
  respawnTimePoint,
  shouldPollGameHint
} from './game-hint-poll'

const ON = { enabled: true, showThreat: true, showAntiHeal: true, showEvent: true, showItems: true }
const OFF_ALL = {
  enabled: true,
  showThreat: false,
  showAntiHeal: false,
  showEvent: false,
  showItems: false
}

describe('1.6.80 对局内提示：何时轮询', () => {
  it('总开关 + 任意一项内容才算开着', () => {
    expect(hintFeatureEnabled(ON)).toBe(true)
    expect(hintFeatureEnabled({ ...ON, enabled: false })).toBe(false)
    expect(hintFeatureEnabled(OFF_ALL)).toBe(false)
    expect(hintFeatureEnabled({ ...OFF_ALL, showItems: true })).toBe(true)
    expect(hintFeatureEnabled({ ...OFF_ALL, showEvent: true })).toBe(true)
  })
  it('只在对局进行中轮询，结束 / 重连 / 大厅都停', () => {
    expect(gameProcessLikelyRunning('InProgress')).toBe(true)
    for (const ph of [
      'None',
      'Lobby',
      'ChampSelect',
      'GameStart',
      'Reconnect',
      'WaitingForStats',
      'PreEndOfGame',
      'EndOfGame',
      null,
      undefined
    ])
      expect(gameProcessLikelyRunning(ph)).toBe(false)
  })
  it('一局的完整流程：选人不轮询 → 进游戏开始 → 结束立即停 → 下一局再开', () => {
    const seq = [
      'ChampSelect',
      'GameStart',
      'InProgress',
      'InProgress',
      'WaitingForStats',
      'EndOfGame',
      'Lobby',
      'ChampSelect',
      'InProgress'
    ]
    expect(seq.map((p) => shouldPollGameHint(ON, p))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
      false,
      false,
      true
    ])
    expect(seq.map((p) => shouldPollGameHint(OFF_ALL, p)).some(Boolean)).toBe(false)
  })
})

describe('1.6.80 复活时间点', () => {
  it('以请求往返的中点为准', () => {
    expect(respawnTimePoint({ sentAt: 1000, receivedAt: 1200, respawnIn: 10 })).toBe(11100)
    expect(
      respawnTimePoint({ sentAt: 1000, receivedAt: 1200, respawnMs: 9500, respawnIn: 10 })
    ).toBe(10600)
  })
  it('偏差不到 150ms 沿用上次，超过就更新', () => {
    expect(respawnTimePoint({ sentAt: 1000, receivedAt: 1000, respawnIn: 10, prev: 11100 })).toBe(
      11100
    )
    expect(respawnTimePoint({ sentAt: 1000, receivedAt: 1000, respawnIn: 10, prev: 11200 })).toBe(
      11000
    )
    expect(respawnTimePoint({ sentAt: 1000, receivedAt: 1000, respawnIn: 10, prev: 0 })).toBe(11000)
  })
  it('快复活时按剩余时间排下一次', () => {
    expect(deadPollDelay(10_000, 5_000)).toBe(HINT_POLL_DEAD_MS)
    expect(deadPollDelay(10_000, 9_600)).toBe(460)
    expect(deadPollDelay(10_000, 10_000)).toBe(HINT_POLL_DEAD_MS)
    expect(deadPollDelay(10_000, 12_000)).toBe(HINT_POLL_DEAD_MS)
  })
})
