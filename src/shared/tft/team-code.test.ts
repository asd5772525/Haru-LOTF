import { describe, expect, it } from 'vitest'

import {
  TeamCodeError,
  buildTeamCodeFromIds,
  decodeTeamCode,
  encodeTeamCode,
  latestSetKey,
  resolveTeamCode
} from './team-code'

const data = {
  TFTSet18: [{ character_id: 'DA_18_Ahri', display_name: '阿狸18', tier: 4, team_planner_code: 1 }],
  TFTSet19: [
    { character_id: 'DA_Jax19', display_name: '贾克斯', tier: 4, team_planner_code: 0x358 },
    { character_id: 'DA_Nasus19', display_name: '内瑟斯', tier: 2, team_planner_code: 0x01a },
    { character_id: 'DA_19_Ahri', display_name: '阿狸', tier: 4, team_planner_code: 0x434 },
    { character_id: 'DA_Summon19', display_name: '召唤物', tier: 0 }
  ]
}

describe('team code', () => {
  it('encodes v2 with zero padding to 10 slots', () => {
    const code = encodeTeamCode([0x358, 0x01a], 'TFTSet19')
    expect(code).toBe('02' + '35801a' + '000'.repeat(8) + 'TFTSet19')
  })

  it('decodes the published example code', () => {
    const d = decodeTeamCode('0235801a03435d35b332025336331000TFTSet16')
    expect(d.version).toBe(2)
    expect(d.setKey).toBe('TFTSet16')
    expect(d.codes).toEqual([0x358, 0x01a, 0x034, 0x35d, 0x35b, 0x332, 0x025, 0x336, 0x331])
  })

  it('round trips', () => {
    const codes = [1, 2, 3, 0xfff, 100]
    expect(decodeTeamCode(encodeTeamCode(codes, 'TFTSet19')).codes).toEqual(codes)
  })

  it('decodes v1 codes', () => {
    const d = decodeTeamCode('010102030405060708090ATFTSet13')
    expect(d.version).toBe(1)
    expect(d.codes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('rejects bad input', () => {
    expect(() => decodeTeamCode('hello')).toThrow(TeamCodeError)
    expect(() => decodeTeamCode('0212TFTSet19')).toThrow(TeamCodeError)
    expect(() => encodeTeamCode(Array(11).fill(1), 'TFTSet19')).toThrow(TeamCodeError)
    expect(() => encodeTeamCode([1], 'Set19')).toThrow(TeamCodeError)
  })

  it('picks the latest set', () => {
    expect(latestSetKey(data)).toBe('TFTSet19')
    expect(latestSetKey({ TFTSet14: [], TFTSet14_Act2: [], TFTSet9: [] })).toBe('TFTSet14_Act2')
  })

  it('builds a code from Tencent hero ids, exact and loose', () => {
    const r = buildTeamCodeFromIds(
      ['DA_Jax19', 'DA_Nasus19', 'da_19_ahri', 'DA_Unknown19', 'DA_Jax19'],
      data
    )
    expect(r.setKey).toBe('TFTSet19')
    expect(r.matched.map((c) => c.display_name)).toEqual(['贾克斯', '内瑟斯', '阿狸'])
    expect(r.missing).toEqual(['DA_Unknown19'])
    expect(resolveTeamCode(r.code, data).champions.map((c) => c.character_id)).toEqual([
      'DA_Jax19',
      'DA_Nasus19',
      'DA_19_Ahri'
    ])
  })

  it('errors when the set is unknown', () => {
    expect(() => resolveTeamCode(encodeTeamCode([1], 'TFTSet3'), data)).toThrow(TeamCodeError)
    expect(() => buildTeamCodeFromIds(['x'], {})).toThrow(TeamCodeError)
  })
})
