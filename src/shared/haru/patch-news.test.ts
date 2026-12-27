import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { parsePatchPage } from './news'
import { PATCH_2623_MAYHEM_HTML, PATCH_2624_HTML } from './news.fixtures'
import {
  dirCounts,
  filterNewsGroups,
  groupAramPatch,
  groupCount,
  groupTftPatch,
  summaryOf
} from './patch-news'
import { type TftPatchNotes, parseTftPatchExtras, parseTftPatchLines } from './tft-patch'

const tftLines = readFileSync(join(__dirname, 'fixture-tft-patch-19.2.txt'), 'utf8').split('\n')
const tft: TftPatchNotes = {
  version: '19.2',
  docId: 'd',
  url: 'u',
  publishedAt: '2026-12-15 21:09:09',
  changes: parseTftPatchLines(tftLines),
  extras: parseTftPatchExtras(tftLines)
}

describe('tft patch extras + grouping', () => {
  it('parses cost and extra sections from 19.2', () => {
    const lillia = tft.changes.find((c) => c.name === '莉莉娅')!
    expect(lillia.cost).toBe(1)
    expect(tft.changes.find((c) => c.name === '吉格斯')!.cost).toBe(1)
    const sections = new Set(tft.extras!.map((x) => x.section))
    expect([...sections]).toEqual(['系统改动', '强化符文', '装备', '神器', '小型改动', 'BUG修复'])
    const ax = tft.extras!.find((x) => x.name === '狂斧渐强音')!
    expect(ax).toMatchObject({ section: '强化符文', dir: 'buff' })
    expect(tft.extras!.find((x) => x.name === '千刀万剐')!.dir).toBe('nerf')
    expect(tft.extras!.find((x) => x.name === '巨星能量')!.note).toContain('暂时停用')
    expect(tft.extras!.find((x) => x.name === '坚定之心生命值')).toMatchObject({
      section: '装备',
      dir: 'buff'
    })
    expect(tft.extras!.find((x) => x.name === '开场奇遇')!.lines[0]).toContain('开场奇遇的一致性')
    const garen = tft.extras!.find((x) => x.name === '3星4费盖伦')!
    expect(garen.lines).toHaveLength(2)
  })

  it('groups into 英雄(by cost) / 羁绊 / 装备·强化 / 系统', () => {
    const g = groupTftPatch(tft)
    expect(g.map((x) => x.title)).toEqual(['英雄', '羁绊', '装备 / 强化', '系统'])
    const hero = g[0]
    expect(hero.subgroups.map((s) => s.title)).toEqual([
      '1 费',
      '2 费',
      '3 费',
      '4 费',
      '5 费及以上'
    ])
    expect(hero.subgroups[0].entries.map((e) => e.name)).toContain('莉莉娅')
    expect(hero.subgroups[0].entries[0].chessName).toBeTruthy()
    expect(g[1].subgroups[0].entries.find((e) => e.name === '法师')!.dir).toBe('buff')
    expect(g[2].subgroups.map((s) => s.title)).toEqual(['强化符文', '装备', '神器'])
    expect(g[3].subgroups.map((s) => s.title)).toEqual(['系统', '小型改动', 'BUG修复'])
  })

  it('uses chess data for cost when the notice has none', () => {
    const p: TftPatchNotes = {
      ...tft,
      changes: [{ name: '阿狸', kind: 'champion', dir: 'buff', lines: ['伤害：1 → 2'] }],
      extras: []
    }
    const g = groupTftPatch(p, (n) => (n === '阿狸' ? 4 : undefined))
    expect(g[0].subgroups[0].title).toBe('4 费')
  })

  it('filters by direction and search, keeps counts', () => {
    const g = groupTftPatch(tft)
    const c = dirCounts(g)
    expect(c.buff).toBeGreaterThan(10)
    expect(c.nerf).toBeGreaterThan(5)
    const buffs = filterNewsGroups(g, { dir: 'buff' })
    expect(
      buffs.every((x) => x.subgroups.every((s) => s.entries.every((e) => e.dir === 'buff')))
    ).toBe(true)
    expect(groupCount(buffs[0])).toBe(dirCounts([g[0]]).buff)
    const s = filterNewsGroups(g, { q: '纳什之牙' })
    expect(s.map((x) => x.key)).toEqual(['items'])
    expect(filterNewsGroups(g, { q: '不存在的东西' })).toEqual([])
  })

  it('summary is one short line', () => {
    expect(summaryOf(['  a   b  '])).toBe('a b')
    expect(summaryOf([], '说明')).toBe('说明')
    expect(summaryOf(['x'.repeat(80)]).length).toBe(60)
  })
})

describe('aram grouping', () => {
  it('26.24: 海克斯/强化, 装备, 其他', () => {
    const notes = parsePatchPage(PATCH_2624_HTML, {
      version: '26.24',
      docId: '3',
      url: 'u',
      publishedAt: '2026-12-09'
    })!
    const g = groupAramPatch(notes)
    const keys = g.map((x) => x.key)
    expect(keys).toContain('hex')
    expect(keys).toContain('items')
    expect(keys).toContain('other')
    const items = g.find((x) => x.key === 'items')!
    expect(items.subgroups[0].entries[0]).toMatchObject({
      name: '冰脉护手',
      dir: 'buff',
      summary: '技能急速：15 → 20'
    })
    // BUG修复（只有列表）进「其他」，带小标签
    const other = g.find((x) => x.key === 'other')!
    expect(other.subgroups[0].entries.some((e) => e.sub === 'BUG修复')).toBe(true)
  })
  it('26.23: 英雄调整 with buff/nerf chips', () => {
    const notes = parsePatchPage(PATCH_2623_MAYHEM_HTML, {
      version: '26.23',
      docId: '2',
      url: 'u',
      publishedAt: '2026-11-18'
    })!
    const g = groupAramPatch(notes)
    expect(g[0].title).toBe('英雄调整')
    const dirs = new Set(g[0].subgroups[0].entries.map((e) => e.dir))
    expect(dirs.has('buff') || dirs.has('nerf')).toBe(true)
  })
  it('empty input', () => {
    expect(groupAramPatch(null)).toEqual([])
    expect(groupTftPatch(undefined)).toEqual([])
  })
})
