import { describe, expect, it } from 'vitest'

import {
  type LineupFilterState,
  extraFilterCount,
  lineupDataHealth,
  matchesLineupFilter,
  qualityPasses,
  shortLineupTime,
  isSplitLayout
} from './lineup-filter'

const base: LineupFilterState = {
  keyword: '',
  quality: 'all',
  heroId: null,
  author: null,
  onlyFavorites: false,
  hideStale: false
}
const L = (o: Partial<{ name: string; quality: string; author: string; heroes: string[] }>) => ({
  name: o.name ?? '爵士阿狸猫',
  quality: o.quality ?? 'S',
  author: o.author ?? '手刃猫咪',
  heroes: (o.heroes ?? ['TFT_Ahri', 'TFT_Yuumi']).map((heroId) => ({ heroId }))
})
const names: Record<string, string> = { TFT_Ahri: '阿狸', TFT_Yuumi: '悠米', TFT_Garen: '盖伦' }
const ctx = {
  isFavorite: (l: { name: string }) => l.name === '收藏的',
  isStale: (l: { author: string }) => l.author === '旧',
  heroName: (id: string) => names[id]
}

describe('qualityPasses', () => {
  it('S 档含 SS，A 档含 S', () => {
    expect(qualityPasses('SS', 'S')).toBe(true)
    expect(qualityPasses('A', 'S')).toBe(false)
    expect(qualityPasses('S', 'A')).toBe(true)
    expect(qualityPasses('B', 'A')).toBe(false)
    expect(qualityPasses('B', 'all')).toBe(true)
  })
})

describe('matchesLineupFilter', () => {
  it('关键字匹配阵容名或英雄名', () => {
    expect(matchesLineupFilter(L({}), { ...base, keyword: '阿狸' }, ctx)).toBe(true)
    expect(matchesLineupFilter(L({}), { ...base, keyword: '悠米' }, ctx)).toBe(true)
    expect(matchesLineupFilter(L({}), { ...base, keyword: '盖伦' }, ctx)).toBe(false)
  })
  it('收藏、英雄、来源、旧版本、评级', () => {
    expect(matchesLineupFilter(L({}), { ...base, onlyFavorites: true }, ctx)).toBe(false)
    expect(matchesLineupFilter(L({ name: '收藏的' }), { ...base, onlyFavorites: true }, ctx)).toBe(true)
    expect(matchesLineupFilter(L({}), { ...base, heroId: 'TFT_Garen' }, ctx)).toBe(false)
    expect(matchesLineupFilter(L({}), { ...base, author: '别人' }, ctx)).toBe(false)
    expect(matchesLineupFilter(L({ author: '旧' }), { ...base, hideStale: true }, ctx)).toBe(false)
    expect(matchesLineupFilter(L({ quality: 'A' }), { ...base, quality: 'S' }, ctx)).toBe(false)
  })
  it('extraFilterCount', () => {
    expect(extraFilterCount({ heroId: 'x', author: null })).toBe(1)
    expect(extraFilterCount({ heroId: 'x', author: 'y' })).toBe(2)
  })
})

describe('lineupDataHealth', () => {
  it('分出 ok / warn / bad / loading', () => {
    expect(lineupDataHealth({ count: 0, isLoading: true })).toBe('loading')
    expect(lineupDataHealth({ count: 0, error: '超时' })).toBe('bad')
    expect(lineupDataHealth({ count: 8, error: '超时' })).toBe('warn')
    expect(lineupDataHealth({ count: 2, ageHint: '近 7 天只更新了 2 套' })).toBe('warn')
    expect(lineupDataHealth({ count: 8 })).toBe('ok')
  })
})

describe('isSplitLayout / shortLineupTime', () => {
  it('两栏按容器宽度 ≥ 1360（可传自定义阈值）', () => {
    expect(isSplitLayout(1359)).toBe(false)
    expect(isSplitLayout(1360)).toBe(true)
    expect(isSplitLayout(1180, 1180)).toBe(true)
  })
  it('今天 / 昨天 / 日期', () => {
    const now = new Date(2026, 11, 17, 10, 0)
    expect(shortLineupTime('2026-12-17 09:05:00', now)).toBe('今天 09:05')
    expect(shortLineupTime('2026-12-16 23:59:00', now)).toBe('昨天 23:59')
    expect(shortLineupTime('2026-12-10 11:16:16', now)).toBe('12-10 11:16')
    expect(shortLineupTime('', now)).toBe('')
  })
})
