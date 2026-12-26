import { describe, expect, it } from 'vitest'

import {
  HARU_LOG_DEDUPE_MS,
  type HaruLogEntry,
  appendLog,
  formatLogTime,
  phaseLog
} from './haru-log'

const e = (t: number, text = 'a', tag: HaruLogEntry['tag'] = 'INFO'): HaruLogEntry => ({
  t,
  tag,
  text,
  tone: 'info'
})

describe('haru-log', () => {
  it('appends newest last and caps length', () => {
    let l: HaruLogEntry[] = []
    for (let i = 0; i < 5; i++) l = appendLog(l, e(i * 60_000, `x${i}`), 3)
    expect(l.map((x) => x.text)).toEqual(['x2', 'x3', 'x4'])
  })

  it('dedupes the same tag+text within the window', () => {
    let l = appendLog([], e(0))
    l = appendLog(l, e(1000))
    expect(l).toHaveLength(1)
    l = appendLog(l, e(HARU_LOG_DEDUPE_MS + 2000))
    expect(l).toHaveLength(2)
    l = appendLog(l, e(HARU_LOG_DEDUPE_MS + 2500, 'a', 'GAME'))
    expect(l).toHaveLength(3)
  })

  it('maps gameflow phases', () => {
    expect(phaseLog('Matchmaking', '极地大乱斗')?.text).toBe('开始排队 · 极地大乱斗')
    expect(phaseLog('ReadyCheck')?.tag).toBe('MATCH')
    expect(phaseLog('None')).toBeNull()
    expect(phaseLog(null)).toBeNull()
  })

  it('formats time as HH:mm:ss', () => {
    expect(formatLogTime(new Date(2026, 0, 1, 9, 5, 7).getTime())).toBe('09:05:07')
  })
})
