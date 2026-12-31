import { describe, expect, it } from 'vitest'

import { findTftHotfixNotes, mergeTftHotfixes, parseTftHotfixLines } from './tft-patch'

// 摘自 lol.qq.com「12月21日云顶之弈不停机更新」（2026-12-21）
const TEXT = `亲爱的召唤师：
团队已于12月21日16:30左右进行了不停机更新，以进行云顶之弈平衡性调整和BUG修复。
2费弈子
【贾克斯】的削弱无需多问，现在大部分对局中你都看得到他的身影。
● 【安妮】 护盾值：325/375/525法术加成 → 300/350/475法术加成
● 【贾克斯】 技能强化攻击伤害：200/300/480法术加成 → 190/285/450法术加成
BUG修复
● 修复了1个服务器崩溃BUG，该BUG偶现于战斗期间【洛克】攻击【悠米】和【德莱文】时。
● 【R&B】现在能正确为【史密奇】的解锁条件提供羁绊计数。`

describe('1.6.93 云顶不停机更新（热补丁）', () => {
  it('认标题', () => {
    const r = findTftHotfixNotes([
      { title: '12月21日云顶之弈不停机更新', docId: 'a', time: '2026-12-21 16:27:14' } as never,
      { title: '19.2云顶之弈版本更新公告', docId: 'b', time: '2026-12-15 21:09:09' } as never,
      { title: '2026年12月8日 不停机更新公告', docId: 'c', time: '2026-12-08' } as never
    ])
    expect(r.map((x) => [x.item.docId, x.date])).toEqual([['a', '12月21日']])
  })
  it('解析弈子改动，跳过说明和 BUG 修复', () => {
    const c = parseTftHotfixLines(TEXT.split('\n'))
    expect(c.map((x) => [x.name, x.kind, x.dir, x.cost])).toEqual([
      ['安妮', 'champion', 'nerf', 2],
      ['贾克斯', 'champion', 'nerf', 2]
    ])
  })
  it('并进大版本改动', () => {
    const base = [
      { name: '贾克斯', kind: 'champion' as const, dir: 'buff' as const, lines: ['a → b'] }
    ]
    const m = mergeTftHotfixes(base, [
      { date: '12月21日', changes: parseTftHotfixLines(TEXT.split('\n')) }
    ])
    expect(m.find((x) => x.name === '贾克斯')?.dir).toBe('adjust')
    expect(m.find((x) => x.name === '安妮')?.lines[0]).toMatch(/^热补丁 12月21日：护盾值/)
    expect(base[0].lines).toHaveLength(1)
  })
})
