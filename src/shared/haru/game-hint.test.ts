import { describe, expect, it } from 'vitest'

import { buildGameHint, planProgress } from './game-hint'

const p = (
  name: string,
  team: string,
  champ: string,
  k: number,
  d: number,
  a: number,
  extra: object = {}
) => ({
  riotId: `${name}#1`,
  championName: champ,
  team,
  scores: { kills: k, deaths: d, assists: a },
  items: [],
  ...extra
})

describe('1.6.65 game hint (Live Client API only)', () => {
  const base = {
    activePlayer: { riotId: 'me#1', currentGold: 1450.7 },
    allPlayers: [
      p('me', 'ORDER', '凯尔', 2, 5, 4, { isDead: true, respawnTimer: 13.2 }),
      p('ally', 'ORDER', '拉克丝', 4, 3, 6),
      p('e1', 'CHAOS', '亚索', 8, 1, 3, { items: [{ itemID: 3033 }, { itemID: 1001 }] }),
      p('e2', 'CHAOS', '盖伦', 3, 4, 2, { items: [{ itemID: 3076 }] }),
      p('e3', 'CHAOS', '提莫', 1, 0, 9)
    ],
    gameData: { gameTime: 600 },
    events: {
      Events: [
        { EventName: 'DragonKill', EventTime: 400, KillerName: 'ally#1', DragonType: 'Fire' },
        { EventName: 'Multikill', EventTime: 560, KillerName: 'e1', KillStreak: 3 },
        { EventName: 'ChampionKill', EventTime: 590, KillerName: 'e1#1' }
      ]
    }
  }

  it('builds the dead-time card', () => {
    const h = buildGameHint(base)!
    expect(h.dead).toBe(true)
    expect(h.respawnIn).toBe(14)
    expect(h.gold).toBe(1450)
    expect(h.score).toEqual({ ally: 6, enemy: 12 })
    expect(h.threat).toEqual({ champion: '亚索', kills: 8, deaths: 1, assists: 3 })
    expect(h.enemyAntiHeal).toBe(2)
    expect(h.event).toBe('对面亚索 三杀')
  })

  it('events older than the window are ignored; ace is relative to my team', () => {
    expect(buildGameHint({ ...base, gameData: { gameTime: 2000 } })!.event).toBeNull()
    const ace = {
      ...base,
      events: { Events: [{ EventName: 'Ace', EventTime: 590, AcingTeam: 'ORDER' }] }
    }
    expect(buildGameHint(ace)!.event).toBe('我方打出团灭')
  })

  it('no data → null; nobody with 3+ kills → no threat', () => {
    expect(buildGameHint(null)).toBeNull()
    expect(buildGameHint({ allPlayers: [] })).toBeNull()
    const calm = {
      ...base,
      allPlayers: base.allPlayers.map((x) => ({
        ...x,
        scores: { kills: 1, deaths: 1, assists: 0 }
      }))
    }
    expect(buildGameHint(calm)!.threat).toBeNull()
  })
})

describe('1.6.76 planProgress', () => {
  it('marks owned items and picks the first missing one as next', () => {
    const r = planProgress(
      { championId: 1, label: '暴击流', items: [{ id: 1, name: '鞋' }, { id: 2, name: 'A' }, { id: 3, name: 'B' }] },
      [1, 99]
    )!
    expect(r.items.map((i) => i.owned)).toEqual([true, false, false])
    expect(r.next?.name).toBe('A')
  })
  it('returns null without a plan', () => {
    expect(planProgress(null, [1])).toBeNull()
  })
})
