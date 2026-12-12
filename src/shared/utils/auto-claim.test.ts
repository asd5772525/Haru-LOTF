import { describe, expect, it } from 'vitest'

import { countManualChoices, planGrantClaims, planMissionClaims } from './auto-claim'

const grant = (id: string, rewards: string[], max?: number, status = 'PENDING_SELECTION') =>
  ({
    info: { id, status },
    rewardGroup: {
      id: `g-${id}`,
      rewards: rewards.map((r) => ({ id: r })),
      selectionStrategyConfig: max === undefined ? null : { maxSelectionsAllowed: max }
    }
  }) as any

const mission = (id: string, groups: string[], max?: number, status = 'SELECT_REWARDS') =>
  ({
    id,
    status,
    rewards: groups.map((g) => ({ rewardGroup: g })),
    rewardStrategy: max === undefined ? undefined : { selectMaxGroupCount: max }
  }) as any

describe('auto-claim', () => {
  it('只自动领没有选择的奖励', () => {
    const plans = planGrantClaims([
      grant('a', ['x']),
      grant('b', ['x', 'y'], 1),
      grant('c', ['x', 'y'], 2),
      grant('d', ['x'], undefined, 'SELECTED'),
      grant('e', [])
    ])
    expect(plans.map((p) => p.item.info.id)).toEqual(['a', 'c'])
    expect(plans[1].selections).toEqual(['x', 'y'])
  })

  it('任务：自选留给手动，触发型任务照常提交', () => {
    const plans = planMissionClaims([
      mission('m1', ['r1']),
      mission('m2', ['r1', 'r2'], 1),
      mission('m3', []),
      mission('m4', ['r1'], undefined, 'COMPLETED')
    ])
    expect(plans.map((p) => p.item.id)).toEqual(['m1', 'm3'])
  })

  it('统计需要手动处理的数量', () => {
    expect(
      countManualChoices([grant('a', ['x']), grant('b', ['x', 'y'])], [mission('m', ['1', '2'], 1)])
    ).toBe(2)
  })
})
