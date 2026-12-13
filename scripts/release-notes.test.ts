import { describe, expect, it } from 'vitest'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notesFor, notesFromCommits, parseChangelog } = require('./release-notes.cjs')

const MD = `# 更新内容

## 1.6.3（2026-12-12）

- 第三版

## 1.6.2（2026-12-11）

- 第二版

## 1.6.1

- 第一版
`

describe('release notes', () => {
  it('parses sections', () => {
    expect(parseChangelog(MD).map((s: any) => s.version)).toEqual(['1.6.3', '1.6.2', '1.6.1'])
  })
  it('picks the exact or nearest lower section', () => {
    expect(notesFor(MD, '1.6.2', null)).toBe('- 第二版')
    expect(notesFor(MD, '1.6.5', null)).toBe('- 第三版')
  })
  it('merges sections since the previous release', () => {
    const n = notesFor(MD, '1.6.3', '1.6.1')
    expect(n).toContain('第三版')
    expect(n).toContain('第二版')
    expect(n).not.toContain('第一版')
    expect(notesFor(MD, '1.6.3', '1.6.3')).toBe('')
  })
  it('falls back to commit subjects', () => {
    expect(notesFromCommits(['feat: a', 'Merge branch x', '1.6.3', ''])).toBe('- feat: a')
  })
})
