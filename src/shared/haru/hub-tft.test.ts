import { describe, expect, it } from 'vitest'

import { parseTftMatchHistory } from '../tft/match-history'
import {
  EMPTY_HUB_MODE_STAMPS,
  type HubModeObs,
  buildHubTftGames,
  buildHubTftLineups,
  hubModeOf,
  hubTftSummary,
  packHubTftCache,
  pickCoreUnits,
  placementTone,
  readHubTftCache,
  tftGameJustEnded,
  tftQueueLabel,
  timeAgo,
  trackHubModeStamps,
  traitStyleOf
} from './hub-tft'

describe('hubModeOf', () => {
  it('云顶进程 / 客户端开着 → 云顶', () => {
    expect(hubModeOf({ tftProcessRunning: true })).toBe('tft')
    expect(hubModeOf({ tftClientActive: true, lcuPhase: 'None' })).toBe('tft')
  })
  it('英雄联盟客户端里正在大乱斗 → 大乱斗，即使云顶开着', () => {
    expect(
      hubModeOf({ tftProcessRunning: true, lcuPhase: 'ChampSelect', lcuGameMode: 'KIWI' })
    ).toBe('aram')
    expect(hubModeOf({ lcuPhase: 'Lobby', lcuGameMode: 'ARAM', lastMode: 'tft' })).toBe('aram')
  })
  it('英雄联盟客户端当前房间是云顶 → 云顶', () => {
    expect(hubModeOf({ lcuPhase: 'Lobby', lcuGameMode: 'TFT' })).toBe('tft')
  })
  it('空闲时看上次用的模式', () => {
    expect(hubModeOf({ lcuPhase: 'None', lastMode: 'tft' })).toBe('tft')
    expect(hubModeOf({ lcuPhase: 'None', lastMode: 'kiwi' })).toBe('aram')
    expect(hubModeOf({})).toBe('aram')
    // 阶段 None 时残留的 gameMode 不算
    expect(hubModeOf({ lcuPhase: 'None', lcuGameMode: 'ARAM', lastMode: 'tft' })).toBe('tft')
  })
  it('别的模式（峡谷）在进行 → 不按上次的云顶', () => {
    expect(hubModeOf({ lcuPhase: 'Lobby', lcuGameMode: 'CLASSIC', lastMode: 'tft' })).toBe('aram')
  })
})

describe('名次 / 羁绊 / 时间 / 队列', () => {
  it('placementTone', () => {
    expect([1, 2, 3, 4, 5, 8, 0].map(placementTone)).toEqual([
      'gold',
      'silver',
      'bronze',
      'bronze',
      'grey',
      'grey',
      'grey'
    ])
  })
  it('traitStyleOf', () => {
    expect(traitStyleOf(0, [2, 4])).toBe(0)
    expect(traitStyleOf(1, [1])).toBe(3)
    expect(traitStyleOf(2, [2, 4])).toBe(1)
    expect(traitStyleOf(4, [2, 4])).toBe(3)
    expect(traitStyleOf(3, [2, 3, 4])).toBe(2)
    expect([2, 4, 6, 8].map((a) => traitStyleOf(a, [2, 4, 6, 8]))).toEqual([1, 2, 3, 4])
    expect(traitStyleOf(5, [2, 4])).toBe(0)
  })
  it('timeAgo', () => {
    const now = 1_000_000_000_000
    expect(timeAgo(now - 20_000, now)).toBe('刚刚')
    expect(timeAgo(now - 12 * 60_000, now)).toBe('12 分钟前')
    expect(timeAgo(now - 3 * 3600_000, now)).toBe('3 小时前')
    expect(timeAgo(now - 2 * 86400_000, now)).toBe('2 天前')
    expect(timeAgo(0, now)).toBe('')
  })
  it('tftQueueLabel', () => {
    expect(tftQueueLabel(1100, 'standard', 16)).toBe('排位 · S16')
    expect(tftQueueLabel(9999, 'pairs', 16)).toBe('双人作战 · S16')
    expect(tftQueueLabel(9999, 'x', 0)).toBe('云顶')
  })
  it('tftGameJustEnded', () => {
    expect(tftGameJustEnded('InProgress', 'EndOfGame')).toBe(true)
    expect(tftGameJustEnded('InGame', 'Lobby')).toBe(true)
    expect(tftGameJustEnded('Lobby', 'Matchmaking')).toBe(false)
    expect(tftGameJustEnded('EndOfGame', 'EndOfGame')).toBe(false)
  })
})

const me = 'me'
const rawHistory = {
  games: [
    {
      metadata: { match_id: 'CN_1' },
      json: {
        game_datetime: 5000,
        game_length: 1900,
        queue_id: 1100,
        tft_game_type: 'standard',
        tft_set_number: 16,
        participants: [
          {
            puuid: me,
            placement: 1,
            level: 9,
            units: [
              { character_id: 'TFT16_Poppy', tier: 2, rarity: 0, itemNames: [] },
              {
                character_id: 'TFT16_Ahri',
                tier: 3,
                rarity: 4,
                itemNames: ['TFT_Item_JeweledGauntlet', 'TFT_Item_BlueBuff']
              },
              { character_id: 'TFT16_Unknown', tier: 1, rarity: 2, itemNames: [] }
            ],
            traits: [
              { name: 'TFT16_Sorcerer', num_units: 4, style: 3 },
              { name: 'TFT16_Bastion', num_units: 2, style: 1 },
              { name: 'TFT16_Dead', num_units: 1, style: 0 }
            ]
          }
        ]
      }
    },
    {
      metadata: { match_id: 'CN_0' },
      json: {
        game_datetime: 1000,
        queue_id: 1090,
        tft_set_number: 16,
        participants: [{ puuid: me, placement: 6, units: [], traits: [] }]
      }
    }
  ]
}

const lk = {
  chessByKey: new Map([
    ['ahri', { name: '阿狸', image: 'ahri.png', cost: 4 }],
    ['poppy', { name: '波比', image: 'poppy.png', cost: 1 }]
  ]),
  traitByKey: new Map([['sorcerer', { name: '法师', image: 'sorc.png' }]]),
  equipByKey: new Map([['jeweledgauntlet', { name: '珠光护手', image: 'jg.png' }]])
}

describe('近五局整理', () => {
  const games = parseTftMatchHistory(rawHistory, me)

  it('新的在前、名次色、核心棋子按装备 / 星级排序', () => {
    const rows = buildHubTftGames(games, lk, 5000 + 3 * 3600_000)
    expect(rows.map((r) => r.place)).toEqual([1, 6])
    expect(rows[0].tone).toBe('gold')
    expect(rows[0].ago).toBe('3 小时前')
    expect(rows[0].queue).toBe('排位 · S16')
    expect(rows[0].units.map((u) => u.name)).toEqual(['阿狸', '波比', 'Unknown'])
    // 认不出的装备不显示
    expect(rows[0].units[0].items).toEqual(['jg.png'])
    expect(rows[0].traits.map((t) => [t.name, t.style])).toEqual([
      ['法师', 3],
      ['Bastion', 1]
    ])
  })

  it('摘要', () => {
    expect(hubTftSummary(games)).toEqual({ n: 2, avg: '3.5', top4: 1, first: 1 })
    expect(hubTftSummary([]).avg).toBe('-')
  })

  it('缓存来回', () => {
    const c = readHubTftCache(packHubTftCache(me, games, 42))
    expect(c?.puuid).toBe(me)
    expect(c?.games).toHaveLength(2)
    expect(readHubTftCache('{bad')).toBeNull()
    expect(readHubTftCache(null)).toBeNull()
  })

  it('pickCoreUnits 最多 n 个', () => {
    const u = [
      { star: 1, items: [] },
      { star: 3, items: [] },
      { star: 1, items: [1, 2] }
    ]
    expect(pickCoreUnits(u, 2)).toEqual([u[2], u[1]])
  })
})

describe('国服头部阵容整理', () => {
  const chessById = new Map([
    ['A', { name: '甲', image: 'a.png', cost: 4, raceIds: ['r1'], jobIds: ['j1'] }],
    ['B', { name: '乙', image: 'b.png', cost: 1, raceIds: ['r1'], jobIds: [] }],
    ['C', { name: '丙', image: 'c.png', cost: 2, raceIds: [], jobIds: ['j1'] }]
  ])
  const traits = [
    { id: 'r1', name: '族', image: 'r1.png', levels: [{ count: 2 }, { count: 4 }] },
    { id: 'j1', name: '职', image: 'j1.png', levels: [{ count: 3 }] }
  ]
  const equipById = new Map([['e1', { name: '剑', image: 'e1.png' }]])

  it('主 C 在前、羁绊带档位、统计文字', () => {
    const rows = buildHubTftLineups(
      [
        {
          id: 'L1',
          name: '甲乙',
          heroes: [
            { heroId: 'B', star: 2, equipment: [] },
            { heroId: 'A', star: 2, equipment: ['e1', 'x'] },
            { heroId: 'C', star: 1, equipment: [] },
            { heroId: 'Z', star: 1, equipment: [] }
          ],
          coreHeroIds: [],
          meta: { tier: 'S', rank: 1, carryHeroId: 'A', stats: { avgRank: 3.914, top4: 0.612 } }
        }
      ],
      { chessById, equipById, traits }
    )
    expect(rows[0].carry?.name).toBe('甲')
    expect(rows[0].carry?.items).toEqual(['e1.png'])
    expect(rows[0].units.map((u) => u.name)).toEqual(['甲', '丙', '乙'])
    expect(rows[0].traits).toEqual([{ name: '族', icon: 'r1.png', style: 1, units: 2 }])
    expect(rows[0].stat).toBe('均名 3.91 · 前四 61%')
  })
})

describe('1.6.110 大乱斗房间 vs 云顶：谁后变活跃听谁的', () => {
  it('大乱斗已投入（排 / 选人 / 对局 / 结算）时大乱斗优先，即使云顶更晚', () => {
    for (const p of ['Matchmaking', 'ReadyCheck', 'ChampSelect', 'InProgress', 'EndOfGame'])
      expect(
        hubModeOf({
          tftProcessRunning: true,
          lcuPhase: p,
          lcuGameMode: 'ARAM',
          tftAt: 200,
          aramLobbyAt: 100
        })
      ).toBe('aram')
  })
  it('只是大乱斗房间：云顶后打开 → 云顶（用户 01-02 的情况）', () => {
    expect(
      hubModeOf({
        tftClientActive: true,
        lcuPhase: 'Lobby',
        lcuGameMode: 'ARAM',
        tftAt: 200,
        aramLobbyAt: 100
      })
    ).toBe('tft')
  })
  it('只是大乱斗房间：大乱斗房间更晚 / 一样（启动时都在） → 大乱斗', () => {
    expect(
      hubModeOf({
        tftProcessRunning: true,
        lcuPhase: 'Lobby',
        lcuGameMode: 'KIWI',
        tftAt: 100,
        aramLobbyAt: 200
      })
    ).toBe('aram')
    expect(hubModeOf({ tftProcessRunning: true, lcuPhase: 'Lobby', lcuGameMode: 'ARAM' })).toBe(
      'aram'
    )
  })
  it('云顶没开：大乱斗房间照旧大乱斗', () => {
    expect(hubModeOf({ lcuPhase: 'Lobby', lcuGameMode: 'ARAM', tftAt: 999 })).toBe('aram')
  })
})

describe('trackHubModeStamps', () => {
  const o = (x: Partial<HubModeObs>): HubModeObs => ({
    tftOn: false,
    tftLobbyState: null,
    lcuPhase: 'None',
    lcuGameMode: null,
    ...x
  })
  it('第一次观察不记时间（启动时已经开着的不算「刚变活跃」）', () => {
    const s = trackHubModeStamps(
      EMPTY_HUB_MODE_STAMPS,
      o({ tftOn: true, lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }),
      10
    )
    expect(s.tftAt).toBe(0)
    expect(s.aramLobbyAt).toBe(0)
  })
  it('大乱斗房间挂着，之后打开云顶 → 云顶更晚 → 指挥台云顶', () => {
    let s = trackHubModeStamps(EMPTY_HUB_MODE_STAMPS, o({}), 1)
    s = trackHubModeStamps(s, o({ lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }), 100)
    expect(s.aramLobbyAt).toBe(100)
    s = trackHubModeStamps(s, o({ tftOn: true, lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }), 200)
    expect(s.tftAt).toBe(200)
    expect(
      hubModeOf({
        tftProcessRunning: true,
        lcuPhase: 'Lobby',
        lcuGameMode: 'ARAM',
        tftAt: s.tftAt,
        aramLobbyAt: s.aramLobbyAt
      })
    ).toBe('tft')
  })
  it('云顶开着时大厅状态变化也算云顶活跃；之后再进大乱斗房间 → 大乱斗更晚', () => {
    let s = trackHubModeStamps(
      EMPTY_HUB_MODE_STAMPS,
      o({ tftOn: true, tftLobbyState: 'Frontend' }),
      1
    )
    s = trackHubModeStamps(s, o({ tftOn: true, tftLobbyState: 'Lobby' }), 50)
    expect(s.tftAt).toBe(50)
    s = trackHubModeStamps(
      s,
      o({ tftOn: true, tftLobbyState: 'Lobby', lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }),
      80
    )
    expect(s.aramLobbyAt).toBe(80)
    // 大乱斗房间里待着不重复记
    s = trackHubModeStamps(
      s,
      o({ tftOn: true, tftLobbyState: 'Lobby', lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }),
      90
    )
    expect(s.aramLobbyAt).toBe(80)
    expect(s.tftAt).toBe(50)
  })
  it('对局结束回到大乱斗房间（再来一局）重新记', () => {
    let s = trackHubModeStamps(
      EMPTY_HUB_MODE_STAMPS,
      o({ lcuPhase: 'EndOfGame', lcuGameMode: 'ARAM' }),
      1
    )
    s = trackHubModeStamps(s, o({ lcuPhase: 'Lobby', lcuGameMode: 'ARAM' }), 30)
    expect(s.aramLobbyAt).toBe(30)
  })
})
