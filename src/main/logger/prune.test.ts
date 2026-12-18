import { describe, expect, it } from 'vitest'

import { APP_LOG_RE, LOG_MAX_FILES, LOG_MAX_SIZE, pickLogsToPrune } from './prune'

const MB = 1024 * 1024
const cur = 'LA_20261218_120000000.log'

describe('日志清理（1.6.43）', () => {
  it('轮转参数：5 MB × 5 个', () => {
    expect(LOG_MAX_SIZE).toBe(5 * MB)
    expect(LOG_MAX_FILES).toBe(5)
  })

  it('只认本软件的日志文件名（含轮转后缀）', () => {
    expect(APP_LOG_RE.test('LA_20261218_120000000.log')).toBe(true)
    expect(APP_LOG_RE.test('LA_20261218_1200000001.log')).toBe(true)
    expect(APP_LOG_RE.test('LA_20261218_1200000003.log')).toBe(true)
    expect(APP_LOG_RE.test('TFT.log')).toBe(false)
    expect(APP_LOG_RE.test('LA_notes.txt')).toBe(false)
  })

  it('不动本次启动的文件和其他文件', () => {
    const files = [
      { name: cur, size: 400 * MB, mtimeMs: 10 },
      { name: 'LA_20261218_1200000001.log', size: 400 * MB, mtimeMs: 9 },
      { name: 'other.log', size: 999 * MB, mtimeMs: 1 }
    ]
    expect(pickLogsToPrune(files, cur)).toEqual([])
  })

  it('旧日志按新到旧保留，超过个数的删掉', () => {
    const files = Array.from({ length: 25 }, (_, i) => ({
      name: `LA_201612${String(i).padStart(2, '0')}_000000000.log`,
      size: 1,
      mtimeMs: i
    }))
    const removed = pickLogsToPrune([...files, { name: cur, size: 1, mtimeMs: 100 }], cur, 20)
    expect(removed).toHaveLength(5)
    // 最旧的 5 个（mtime 0..4）
    expect(removed.sort()).toEqual(files.slice(0, 5).map((f) => f.name).sort())
  })

  it('总大小超过上限的删掉', () => {
    const files = [
      { name: 'LA_20261217_000000000.log', size: 30 * MB, mtimeMs: 3 },
      { name: 'LA_20261216_000000000.log', size: 30 * MB, mtimeMs: 2 },
      { name: 'LA_20261215_000000000.log', size: 10 * MB, mtimeMs: 1 }
    ]
    expect(pickLogsToPrune(files, cur, 20, 50 * MB)).toEqual([
      'LA_20261216_000000000.log',
      'LA_20261215_000000000.log'
    ])
  })
})
