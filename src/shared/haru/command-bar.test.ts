import { describe, expect, it } from 'vitest'

import { type CommandItem, asSummonerQuery, filterCommands, scoreCommand } from './command-bar'

const items: CommandItem[] = [
  { id: 'aa', group: '开关', title: '自动接受', keywords: 'zdjs,accept' },
  { id: 'go-aram', group: '跳转', title: '大乱斗', keywords: 'dld,aram' },
  { id: 'c-157', group: '英雄', title: '亚索 · 大乱斗出装', keywords: 'yasuo,疾风剑豪,ys' },
  { id: 'c-1', group: '英雄', title: '安妮 · 大乱斗出装', keywords: 'annie' }
]

describe('command-bar', () => {
  it('empty query lists non-champion commands', () => {
    expect(filterCommands(items, '').map((i) => i.id)).toEqual(['aa', 'go-aram'])
  })

  it('matches title prefix, title substring and keywords', () => {
    expect(filterCommands(items, '亚索')[0].id).toBe('c-157')
    expect(filterCommands(items, 'yasuo')[0].id).toBe('c-157')
    expect(filterCommands(items, '疾风')[0].id).toBe('c-157')
    expect(filterCommands(items, 'zdjs')[0].id).toBe('aa')
    expect(scoreCommand(items[0], 'xyz')).toBe(0)
  })

  it('title prefix beats keyword hit', () => {
    const r = filterCommands(items, '大乱斗')
    expect(r[0].id).toBe('go-aram')
    expect(r.map((i) => i.id)).toContain('c-157')
  })

  it('detects summoner queries', () => {
    expect(asSummonerQuery('哈鲁#1234')).toBe('哈鲁#1234')
    expect(asSummonerQuery('#1234')).toBeNull()
    expect(asSummonerQuery('哈鲁#')).toBeNull()
    expect(asSummonerQuery('亚索')).toBeNull()
  })
})
