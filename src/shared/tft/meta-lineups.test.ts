import { describe, expect, it } from 'vitest'

import dDay from './fixtures/zm-group-master-d.json'
import vVer from './fixtures/zm-group-master-v.json'
import detailRaw from './fixtures/zm-detail-vayne.json'
import posRaw from './fixtures/zm-position-vayne.json'
import stat from './fixtures/tft-static-s19.json'
import {
  assignTiers,
  metaAge,
  metaScore,
  parseRecentVersions,
  parseZmGroupList,
  rankMetaLineups,
  shrunk,
  versionChanged,
  versionKeyOf,
  zmDataWith
} from './meta-lineups'
import {
  buildMetaTftLineup,
  currentNode,
  guideTempoSteps,
  matchGuide,
  parseZmDetail,
  parseZmPosition,
  stepRound,
  tempoTemplate,
  zmToLocation
} from './meta-normalize'
import { buildOverlayLineup } from './lineup-insights'
import { parseChess, parseEquips, parseTraits } from './tencent-data'

const chess = parseChess(stat.chess)
const traits = [...parseTraits(stat.race, 'race'), ...parseTraits(stat.job, 'job')]
const equips = parseEquips(stat.equip)
const ctx = { chess, traits, equips }

describe('掌盟 group list (real 2026-12-17 大师以上 v)', () => {
  const v = parseZmGroupList(vVer)!
  const d = parseZmGroupList(dDay)!
  it('parses groups and totals', () => {
    expect(v.statDate).toBe('2026-12-17')
    expect(v.period).toBe('16.24')
    expect(v.groups.length).toBe(20)
    expect(v.totalGames).toBeGreaterThan(3000)
    const vayne = v.groups.find((g) => g.carry === '100651' && g.traits[0].id === '10535' && g.traits.length === 5)!
    // 两个变体按场次加权：486 场均 2.1 + 7357 场均 3.4
    expect(vayne.stats.games).toBe(486 + 7357)
    expect(vayne.stats.avgRank).toBeCloseTo((486 * 2.1 + 7357 * 3.4) / 7843, 4)
    expect(vayne.units.length).toBe(9) // 代表变体 = 出场最多的
    expect(vayne.carryItems).toContain('DA_GuinsoosRageblade')
  })
  it('shrinks small samples toward the prior and ranks / tiers', () => {
    expect(shrunk({ games: 0, avgRank: 1, top4: 1, top1: 1, useRate: 0 }).avg).toBe(4.5)
    expect(metaScore({ games: 0, avgRank: 1, top4: 1, top1: 1, useRate: 0 })).toBeCloseTo(0, 6)
    const ranked = rankMetaLineups(v.groups, d.groups, { minGames: 100, tier: '0' })
    expect(ranked[0].tier).toBe('S')
    expect(ranked.filter((x) => x.tier === 'S').length).toBe(Math.ceil(20 * 0.15))
    for (let i = 1; i < ranked.length; i++) expect(ranked[i].score).toBeLessThanOrEqual(ranked[i - 1].score)
    expect(ranked.some((x) => x.trend !== null)).toBe(true)
    expect(ranked[0].detailParams?.tier_part).toBe('0')
  })
  it('never carries augment fields', () => {
    const ranked = rankMetaLineups(v.groups, null, { minGames: 100 })
    expect(JSON.stringify(ranked)).not.toMatch(/augment|rune_id/i)
  })
  it('tiers by quantile', () => {
    const t = assignTiers(Array.from({ length: 10 }, (_, i) => ({ score: 10 - i, stats: { games: 1, avgRank: 4, top4: 0.5, top1: 0.1, useRate: 0 } })))
    expect(t.map((x) => x.tier).join('')).toBe('SSAABBBCCC')
  })
})

describe('版本 / 新鲜度', () => {
  it('picks the TFT version over the client version', () => {
    expect(
      parseRecentVersions({
        result: 0,
        data: { list: [{ version_id: '16.24.8485056', start_time: '2026121717' }, { version_id: '19.2.6144448', start_time: '2026121607' }, { version_id: '19.1.6110175' }] }
      })
    ).toBe('19.2')
  })
  it('version change detection ignores unknown parts', () => {
    const a = versionKeyOf({ zmVersion: '19.2', season: 's19', clientVersion: '16.24' })
    expect(versionChanged(a, versionKeyOf({ zmVersion: '19.3', season: 's19', clientVersion: '16.25' }))).toBe(true)
    expect(versionChanged(a, versionKeyOf({ season: 's19' }))).toBe(false)
    expect(versionChanged(a, versionKeyOf({ zmVersion: '20.1', season: 's20' }))).toBe(true)
    expect(versionChanged(null, a)).toBe(false)
  })
  it('stale after 48 h', () => {
    const now = Date.parse('2026-12-18T16:00:00+08:00')
    expect(metaAge('2026-12-17', now).stale).toBe(false)
    expect(metaAge('2026-12-15', now).stale).toBe(true)
    expect(metaAge('', now).stale).toBe(true)
  })
  it('zmDataWith picks the field that has the key', () => {
    expect(zmDataWith({ result: 0, data: { list: [1] } }, 'list')).toEqual({ list: [1] })
    expect(
      zmDataWith({ result: 0, data: { _fieldValues: { a: '{"x":1}', b: '{"level_data":[]}' } } }, 'level_data')
    ).toEqual({ level_data: [] })
    expect(zmDataWith({ result: 101, data: {} }, 'x')).toBeNull()
  })
})

describe('详情 / 站位 → 小窗结构', () => {
  const detail = parseZmDetail(detailRaw)!
  const pos = parseZmPosition(posRaw)!
  const v = parseZmGroupList(vVer)!
  const ranked = rankMetaLineups(v.groups, null, { minGames: 100, tier: '0' })
  const m = ranked.find((x) => x.detailParams?.main_traits_id === '10535,4;10521,3;10544,3;10545,3;10557,3')!

  it('parses level / stars / items and drops augments', () => {
    expect(detail.levels.map((l) => l.level)).toEqual([8, 9, 10])
    expect(detail.stars['100651'].s2).toBeGreaterThan(0.9)
    expect(detail.unitItems['100651'].length).toBeGreaterThan(0)
    expect(JSON.stringify(detail)).not.toMatch(/augment|PortableForge/)
  })
  it('positions: 掌盟 y=4 front → 腾讯 row 1', () => {
    expect(zmToLocation({ x: 2, y: 4 })).toBe('1,2')
    expect(zmToLocation({ x: 7, y: 1 })).toBe('4,7')
    expect(pos.final['100662']).toEqual({ x: 2, y: 4 })
    expect(pos.boards.map((b) => b.degree)).toEqual([3, 4, 5, 6, 7, 8])
  })
  it('builds a TftLineup with name, tempo, board and tips', () => {
    const l = buildMetaTftLineup(m, ctx, {
      sourceLabel: '国服掌盟大师以上',
      tierLabel: '大师以上',
      statDate: '2026-12-17',
      period: '16.24',
      season: '2026.S19',
      detail,
      position: pos
    })!
    expect(l.name).toMatch(/^4主宰3.+·薇恩$/)
    expect(l.needLevel).toBe(9)
    expect(l.meta.steps.length).toBe(5)
    expect(l.meta.steps.map((s) => s.at)).toContain('5-1')
    expect(l.dTimeInfo).toMatch(/4-2 升 8.*\/.*5-1 升 9 大搜/)
    const vayne = l.heroes.find((h) => h.heroId === l.meta.carryHeroId)!
    expect(vayne.equipment.length).toBe(3)
    expect(vayne.location).toBe('3,2')
    expect(l.heroes.every((h) => /^\d,\d$/.test(h.location))).toBe(true)
    expect(l.earlyHeroes.length).toBe(4)
    expect(l.midHeroes.length).toBe(7)
    expect(l.locationInfo).toMatch(/^前排：/)
    expect(l.hexRecommend).toEqual([])
    expect(JSON.stringify(l)).not.toMatch(/Augment|augment/)

    const ov = buildOverlayLineup(l, new Map(chess.map((c) => [c.heroId, c])), new Map(equips.map((e) => [e.key, e])))
    expect(ov.heroes[0].heroId).toBe(l.meta.carryHeroId)
    expect(ov.heroes[0].items[0].formula?.length).toBe(2)
    expect(ov.components?.length).toBe(9)
    expect(ov.components?.some((c) => /FryingPan/.test(c.key))).toBe(false)
    expect(ov.steps?.length).toBe(5)
    expect(ov.tips?.map((t) => t.label)).toContain('主C')
    expect(ov.source).toContain('统计 2026-12-17')
  })
  it('drops lineups with unknown units (new season)', () => {
    expect(buildMetaTftLineup({ ...m, units: [...m.units, '999999'] }, ctx, { sourceLabel: '', tierLabel: '', statDate: '', period: '', season: '' })).toBeNull()
  })
  it('borrows guide text when carry matches and overlap ≥ 60%', () => {
    const l = buildMetaTftLineup(m, ctx, { sourceLabel: 's', tierLabel: 't', statDate: '2026-12-17', period: '16.24', season: '' })!
    const carryFirst = [...l.heroes].sort((a, b) => Number(b.heroId === l.meta.carryHeroId) - Number(a.heroId === l.meta.carryHeroId))
    const guide = {
      ...l,
      id: 'g1',
      name: '攻略',
      author: '兔顶之弈',
      coreHeroIds: [],
      heroes: carryFirst.slice(0, 7).map((h) => ({ ...h, equipment: h.heroId === l.meta.carryHeroId ? ['a', 'b', 'c'] : [] })),
      locationInfo: '作者站位'
    }
    expect(matchGuide(l.meta.carryHeroId, l.heroes.map((h) => h.heroId), [guide as any])?.guide.id).toBe('g1')
    const l2 = buildMetaTftLineup(m, ctx, { sourceLabel: 's', tierLabel: 't', statDate: '', period: '', season: '', guides: [guide as any] })!
    expect(l2.locationInfo).toBe('作者站位')
    expect(l2.meta.guide?.author).toBe('兔顶之弈')
    const few = { ...guide, heroes: guide.heroes.slice(0, 4) }
    expect(matchGuide(l.meta.carryHeroId, l.heroes.map((h) => h.heroId), [few as any])).toBeNull()
  })
})

describe('节奏 / 回合', () => {
  it('templates', () => {
    expect(tempoTemplate(8, null).map((s) => `${s.at} ${s.title}`)).toContain('4-2 升 8 大搜')
    expect(tempoTemplate(7, { cost: 3 }).some((s) => s.title.includes('追三'))).toBe(true)
    expect(tempoTemplate(6, { cost: 1 })[2].at).toBe('3-1')
  })
  it('round stepping and node', () => {
    expect(stepRound('1-4', 1)).toBe('2-1')
    expect(stepRound('2-1', -1)).toBe('1-4')
    expect(stepRound('3-7', 1)).toBe('4-1')
    const steps = tempoTemplate(8, null)
    expect(currentNode(steps, '4-1')).toMatchObject({ done: 2, next: 3 })
    expect(currentNode(steps, '1-1')).toMatchObject({ done: -1, next: 0 })
    expect(currentNode(steps, '6-1').finished).toBe(true)
  })
  it('guide steps use author text', () => {
    const s = guideTempoSteps({ needLevel: 8, earlyInfo: '前期走海之歌。后面', dTimeInfo: '4-2升8大搜。', earlyRound: '2-3' } as any)
    expect(s[0]).toMatchObject({ at: '2-3', text: '前期走海之歌' })
    expect(s.find((x) => x.title.includes('大搜'))?.text).toBe('4-2升8大搜')
  })
})
