import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  findTftPatchNotes,
  lineDirection,
  matchPatchChampion,
  parseTftPatchLines
} from './tft-patch'

const lines = readFileSync(join(__dirname, 'fixture-tft-patch-19.2.txt'), 'utf8').split('\n')

describe('tft patch notes', () => {
  it('finds TFT patch titles only', () => {
    const r = findTftPatchNotes([
      { docId: '1', title: '26.24版本更新公告', time: '', cover: null },
      { docId: '2', title: '19.1云顶之弈版本更新公告', time: '', cover: null },
      { docId: '3', title: '19.2云顶之弈版本更新公告', time: '', cover: null }
    ])
    expect(r.map((x) => x.version)).toEqual(['19.2', '19.1'])
  })

  it('line direction', () => {
    expect(lineDirection('治疗量：305/375 → 330/400')).toBe(1)
    expect(lineDirection('基础法力值：30/70 → 30/65')).toBe(1)
    expect(lineDirection('(6)层级伤害增幅：35% → 38%')).toBe(1)
    expect(lineDirection('无视抗性：40% → 35%')).toBe(-1)
    expect(lineDirection('连败中断惩罚：20% → 10%')).toBe(1)
    expect(lineDirection('现在会在战斗中逐步增强')).toBe(0)
  })

  it('parses 19.2', () => {
    const r = parseTftPatchLines(lines)
    const get = (n: string) => r.find((c) => c.name === n)
    expect(get('法师')).toMatchObject({ kind: 'trait', dir: 'buff' })
    expect(get('法师')!.lines).toHaveLength(2)
    expect(get('莉莉娅')).toMatchObject({ kind: 'champion', dir: 'buff' })
    expect(get('吉格斯')!.dir).toBe('nerf')
    expect(get('韦鲁斯')!.dir).toBe('buff')
    expect(get('璐璐')!.kind).toBe('champion')
    expect(get('离子火花')!.dir).toBe('buff')
    expect(get('阿卡丽(K/DA)')!.dir).toBe('nerf')
    expect(r.filter((c) => c.kind === 'champion').length).toBeGreaterThan(25)
  })

  it('matches champion names', () => {
    const chess = [
      { name: '阿卡丽', races: 'K/DA', jobs: '' },
      { name: '阿卡丽', races: '真实伤害', jobs: '' },
      { name: '璐璐' }
    ]
    expect(matchPatchChampion('阿卡丽(K/DA)', chess)).toBe(chess[0])
    expect(matchPatchChampion(' 璐璐', chess)).toBe(chess[2])
    expect(matchPatchChampion('不存在', chess)).toBeNull()
  })
})
