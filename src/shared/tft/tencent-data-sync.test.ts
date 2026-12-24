import { describe, expect, it } from 'vitest'

import {
  type TftEquip,
  alignLineupHeroIds,
  craftableFromComponents,
  equipGroupType,
  isEmblem,
  parseChess,
  parseEquips,
  parseLineups,
  radiantBaseMap,
  scoreLineupsByItems,
  validateTftData,
  TFT_LINEUP_DROP_RATIO,
  TFT_LINEUP_MIN
} from './tencent-data'

/** 按 19.2（2026-12-16）腾讯数据裁剪的小样本，字段结构与线上一致 */
const head = { version: '16.24', season: '2026.S19', modeId: '1', time: '2026-12-15 15:49:23' }

const chessNames: [string, string, string, string, string][] = [
  ['DA_Ahri19', '阿狸', '4', 'DA_KDA19', 'DA_Choreographer19'],
  ['DA_SeraphineIndie19', '萨勒芬妮', '2', 'DA_Seraphine19_IndieTrait', ''],
  ['DA_Annie19', '安妮', '2', 'DA_IonicSpark19', 'DA_Arcanist19'],
  ['DA_Kennen19', '凯南', '1', 'DA_TrueDamage19', 'DA_Bodyguard19']
]
// validateTftData 要求商店棋子 ≥40，用编号补齐
const filler = Array.from({ length: 40 }, (_, i) => [
  `DA_Unit${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}19`,
  `棋子${i}`,
  String((i % 5) + 1),
  'DA_KDA19',
  ''
]) as [string, string, string, string, string][]

const chessRaw = {
  ...head,
  data: [...chessNames, ...filler, ['DA_OceanSong19_Maracas', '砂槌', '0', '', '']].map(
    ([id, name, price, raceIds, jobIds], i) => ({
      chessId: String(100572 + i),
      title: null,
      name: `${id.toLowerCase()}.png`,
      displayName: name,
      hero_EN_name: id,
      raceIds,
      jobIds,
      price,
      races: '',
      jobs: '',
      skillName: '技能',
      skillIntroduce: '<b>造成</b>伤害'
    })
  )
}

const trait = (kind: 'race' | 'job', id: string, key: string) => ({
  [kind === 'race' ? 'raceId' : 'jobId']: id,
  name: key,
  traitId: id,
  introduce: 'x',
  alias: `${key.toLowerCase()}.png`,
  characterid: key,
  level: { '2': '<row>(2) 12%</row>' },
  imagePath: 'u'
})
const raceRaw = {
  ...head,
  data: [
    ['10513', 'DA_KDA19'],
    ['10514', 'DA_IonicSpark19'],
    ['10515', 'DA_TrueDamage19'],
    ['10520', 'DA_Seraphine19_IndieTrait'],
    ['10521', 'DA_A19'],
    ['10522', 'DA_B19'],
    ['10523', 'DA_C19']
  ].map(([id, key]) => trait('race', id, key))
}
const jobRaw = {
  ...head,
  data: [
    ['10516', 'DA_Arcanist19'],
    ['10517', 'DA_Choreographer19'],
    ['10518', 'DA_Bodyguard19'],
    ['10519', 'DA_D19']
  ].map(([id, key]) => trait('job', id, key))
}

const comps = [
  'BFSword',
  'ChainVest',
  'FryingPan',
  'GiantsBelt',
  'NeedlesslyLargeRod',
  'NegatronCloak',
  'RecurveBow',
  'SparringGloves',
  'Spatula',
  'TearOfTheGoddess'
]
const equipRow = (id: string, type: string, name: string, key: string, extra: object = {}) => ({
  equipId: id,
  type,
  name,
  effect: '<br>效果',
  formula: '',
  imagePath: 'u',
  jobId: '0',
  raceId: '0',
  isShow: '1',
  englishName: key,
  ...extra
})
const equipRaw = {
  ...head,
  data: [
    ...comps.map((c, i) => equipRow(String(93728 + i), '1', c, `DA_Component_${c}`)),
    // 普通成装（公式写散件英文名）
    ...Array.from({ length: 20 }, (_, i) =>
      equipRow(String(93800 + i), '2', `成装${i}`, `DA_Item${i}`, {
        formula: 'DA_Component_BFSword,DA_Component_ChainVest'
      })
    ),
    equipRow('93850', '2', '巨人杀手', 'DA_GiantSlayer', {
      formula: 'DA_Component_BFSword,DA_Component_RecurveBow'
    }),
    equipRow('93851', '3', '光明版巨人杀手', 'DA_GiantSlayerRadiant'),
    // S19：可合成纹章是 type 2，raceId/jobId 写羁绊英文 key
    equipRow('93860', '2', 'K/DA纹章', 'DA_KDA19_Emblem', {
      raceId: 'DA_KDA19',
      formula: 'DA_Component_Spatula,DA_Component_NeedlesslyLargeRod'
    }),
    equipRow('93861', '2', '法师纹章', 'DA_Arcanist19_Emblem', {
      jobId: 'DA_Arcanist19',
      formula: 'DA_Component_FryingPan,DA_Component_NeedlesslyLargeRod'
    }),
    // 不可合成的纹章仍是 type 5
    equipRow('93862', '5', '编舞师纹章', 'DA_Choreographer19_Emblem', {
      jobId: 'DA_Choreographer19'
    })
  ]
}

const hexRaw = {
  ...head,
  data: Object.fromEntries(
    [
      ['DA_Annie19_HeroAugment', '举高点，提伯斯！', '2'],
      ['DA_Kennen19_HeroAugment', '他是电 他是光', '1'],
      ['DA_19_KDACrown', 'K/DA之冕', '3'],
      ['DA_19_KDACirclet', 'K/DA之环', '3'],
      ...Array.from({ length: 50 }, (_, i) => [`DA_Hex${i}`, `符文${i}`, String((i % 3) + 1)])
    ].map(([key, name, type], i) => [
      String(173734 + i),
      {
        id: String(173734 + i),
        type,
        name,
        imgUrl: 'u',
        augments: key,
        hero_EN_name: '',
        isShow: '1',
        hero_enhancement_type: '0',
        description: '获得1个【安妮】'
      }
    ])
  )
}

// 阵容 JSON 仍是旧写法 DA_19_Ahri / DA_Seraphine19_Indie
const lineupRaw = {
  lineup_list: [
    {
      id: '14495',
      quality: 's',
      simulator_season: 's19',
      simulator_edition: '16.24',
      update_time: '2026-12-16 11:16:16',
      lineupauthor_data: { name: '作者' },
      detail: JSON.stringify({
        line_name: '【爵士阿狸】',
        hero_location: [
          {
            hero_id: 'DA_19_Ahri',
            equipment_id: 'DA_GiantSlayer,DA_KDA19_Emblem',
            location: '4,4',
            numStar: '2'
          },
          { hero_id: 'DA_Seraphine19_Indie', equipment_id: '', location: '4,3' },
          { hero_id: 'DA_Annie19', equipment_id: '', location: '1,1' }
        ],
        level_3_heros: 'DA_19_Ahri',
        y21_early_heros: [{ hero_id: 'DA_Seraphine19_Indie', location: '1,2' }],
        hexbuff: { recomm: 'DA_19_KDACrown,DA_Annie19_HeroAugment', replace: '' }
      })
    }
  ]
}

const raw = {
  chess: chessRaw,
  race: raceRaw,
  job: jobRaw,
  equip: equipRaw,
  hex: hexRaw,
  lineups: lineupRaw
}

describe('19.2 腾讯数据', () => {
  it('validateTftData 在 19.2 结构上没有错误', () => {
    const r = validateTftData(raw)
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([])
    expect(r.counts.heroAugments).toBe(2)
    expect(r.counts.lineups).toBe(1)
    expect(r.meta.version).toBe('16.24')
  })

  it('1.6.43 阵容数量：低于下限报错，比上次通过少 30% 以上只告警', () => {
    // 不传选项时不检查（软件运行时就是这样）
    expect(validateTftData(raw).errors).toEqual([])
    // 下限
    const low = validateTftData(raw, { minLineups: TFT_LINEUP_MIN })
    expect(low.errors.some((e) => e.includes('低于下限 19'))).toBe(true)
    expect(validateTftData(raw, { minLineups: 1 }).errors).toEqual([])
    // 骤降：上次 2 套 → 1 套（50% < 70%）告警；上次 1 套不告警；上次没有记录不告警
    const drop = validateTftData(raw, { previousLineups: 2 })
    expect(drop.errors).toEqual([])
    expect(drop.warnings).toEqual(['阵容数量骤降：2 → 1（低于上次通过时的 70%）'])
    expect(validateTftData(raw, { previousLineups: 1 }).warnings).toEqual([])
    expect(validateTftData(raw, { previousLineups: null }).warnings).toEqual([])
    // 70% 边界：1 / 1.4 正好 70%，不算骤降
    expect(validateTftData(raw, { previousLineups: 1.4 }).warnings).toEqual([])
    // 阵容为空时只报「阵容为空」，不重复报下限 / 骤降
    const empty = validateTftData({ ...raw, lineups: { lineup_list: [] } }, { minLineups: 19, previousLineups: 30 })
    expect(empty.errors.filter((e) => e.includes('阵容'))).toEqual(['阵容为空'])
    expect(empty.warnings.some((w) => w.includes('骤降'))).toBe(false)
    expect(TFT_LINEUP_DROP_RATIO).toBe(0.7)
  })

  it('阵容英雄 ID 对齐到棋子表的新写法', () => {
    const chess = parseChess(chessRaw)
    const [l] = alignLineupHeroIds(parseLineups(lineupRaw), chess)
    expect(l.heroes.map((h) => h.heroId)).toEqual([
      'DA_Ahri19',
      'DA_SeraphineIndie19',
      'DA_Annie19'
    ])
    expect(l.earlyHeroes[0].heroId).toBe('DA_SeraphineIndie19')
    expect(l.coreHeroIds).toEqual(['DA_Ahri19'])
    // 不对齐时校验会报错
    expect(
      validateTftData({ ...raw, chess: { ...chessRaw, data: chessRaw.data.slice(2) } }).errors.some(
        (e) => e.includes('DA_19_Ahri')
      )
    ).toBe(true)
  })

  it('type 2 的纹章也按纹章处理', () => {
    const equips = parseEquips(equipRaw)
    const kda = equips.find((e) => e.key === 'DA_KDA19_Emblem')!
    const choreo = equips.find((e) => e.key === 'DA_Choreographer19_Emblem')!
    const sword = equips.find((e) => e.key === 'DA_GiantSlayer')!
    expect(kda.traitId).toBe('DA_KDA19')
    expect([isEmblem(kda), isEmblem(choreo), isEmblem(sword)]).toEqual([true, true, false])
    expect([equipGroupType(kda), equipGroupType(choreo), equipGroupType(sword)]).toEqual([
      '5',
      '5',
      '2'
    ])
    expect(radiantBaseMap(equips).get('93851')).toBe('93850')

    const chess = parseChess(chessRaw)
    const lineups = alignLineupHeroIds(parseLineups(lineupRaw), chess)
    const r = scoreLineupsByItems(lineups, [kda.id], equips, chess)
    expect(r[0]?.matches[0]).toMatchObject({ kind: 'emblem' })
  })

  it('合成公式写英文名时也能按 equipId 选散件合成', () => {
    const equips: TftEquip[] = parseEquips(equipRaw)
    const id = (key: string) => equips.find((e) => e.key === key)!.id
    const names = (parts: string[]) => craftableFromComponents(equips, parts).map((e) => e.name)
    expect(names([id('DA_Component_BFSword'), id('DA_Component_RecurveBow')])).toEqual(['巨人杀手'])
    expect(names([id('DA_Component_Spatula'), id('DA_Component_NeedlesslyLargeRod')])).toEqual([
      'K/DA纹章'
    ])
    // 也接受英文名
    expect(names(['DA_Component_FryingPan', 'DA_Component_NeedlesslyLargeRod'])).toEqual([
      '法师纹章'
    ])
  })

  it('数据明显不对时报错', () => {
    const r = validateTftData({ ...raw, chess: { data: [] }, lineups: { lineup_list: [] } })
    expect(r.errors.length).toBeGreaterThan(0)
  })
})
