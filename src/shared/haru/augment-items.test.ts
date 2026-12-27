import { describe, expect, it } from 'vitest'

import {
  augmentItemSynergies,
  augmentTags,
  namedItems,
  upgradeAugmentsForChampion
} from './augment-items'

const ITEMS = [
  { id: 3031, name: '无尽之刃', categories: ['CriticalStrike', 'Damage'] },
  { id: 3153, name: '破败王者之刃', categories: ['AttackSpeed', 'Damage', 'OnHit', 'LifeSteal'] },
  { id: 3124, name: '鬼索的狂暴之刃', categories: ['AttackSpeed', 'OnHit', 'SpellDamage'] },
  { id: 3089, name: '灭世者的死亡之帽', categories: ['SpellDamage'] },
  { id: 3157, name: '中娅沙漏', categories: ['SpellDamage', 'Armor'] },
  { id: 3084, name: '心之钢', categories: ['Health'] }
]

describe('augment × item synergy', () => {
  it('extracts tags from augment descriptions incl. OnHit placeholders', () => {
    expect(
      augmentTags(
        '发射一根次级弩箭，造成效能削减的附带{{ Item_Keyword_OnHit }}。获得@AttackSpeed*100@%总攻击速度。'
      )
    ).toEqual(['onhit', 'attackSpeed'])
  })
  it('finds items named in the description, longest first', () => {
    expect(namedItems('升级：无尽之刃。你的无尽之刃获得额外暴击', ITEMS)).toEqual([3031])
    expect(namedItems('<b>钢化你心</b>：心之钢的叠层更快', ITEMS)).toEqual([3084])
  })
  it('matches champion items by shared tags and flags upgrade augments', () => {
    const syn = augmentItemSynergies(
      [
        { id: 1, name: '双刀流', desc: '附带{{ Item_Keyword_OnHit }}，获得攻击速度' },
        { id: 2, name: '升级：无尽之刃', desc: '升级你的无尽之刃' }
      ],
      ITEMS,
      [3153, 3124, 3031, 3089]
    )
    expect(syn[0].fits.map((f) => f.itemId)).toEqual([3153, 3124])
    expect(syn[1].named).toEqual([3031])
    expect(upgradeAugmentsForChampion(syn, [3031])).toEqual([{ augmentId: 2, itemIds: [3031] }])
  })
})
