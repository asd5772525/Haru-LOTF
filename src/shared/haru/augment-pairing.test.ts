import { describe, expect, it } from 'vitest'

import { pairAugmentsWithBuild } from './augment-items'

describe('pairAugmentsWithBuild (1.6.45 行内搭配装备)', () => {
  const items = [
    { id: 3031, name: '无尽之刃', categories: ['CriticalStrike'], description: '暴击几率' },
    { id: 3153, name: '破败王者之刃', categories: ['OnHit'], description: '攻击特效' }
  ]
  it('marks upgrade augments for items the champion builds as 选到就赚', () => {
    const m = pairAugmentsWithBuild(
      [
        { id: 1, name: '升级：无尽之刃', desc: '装备【无尽之刃】后暴击更强' },
        { id: 2, name: '什么都不配', desc: '获得移动速度' }
      ],
      items,
      [3031]
    )
    expect(m.get(1)).toMatchObject({ hot: true, items: [3031] })
    expect(m.has(2)).toBe(false)
  })
})
