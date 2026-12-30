import { describe, expect, it } from 'vitest'

import { groupLobbyQueues } from './lobby-queues'

describe('1.6.89 房间工具模式列表', () => {
  it('只列开放的、按玩法分组，不满足条件的排后面', () => {
    const q = [
      {
        id: 2400,
        name: '海克斯大乱斗',
        gameMode: 'KIWI',
        mapId: 12,
        queueAvailability: 'Available'
      },
      { id: 450, name: '极地大乱斗', gameMode: 'ARAM', mapId: 12, queueAvailability: 'Available' },
      { id: 65, name: '旧大乱斗', gameMode: 'ARAM', mapId: 12, queueAvailability: 'NotAvailable' },
      { id: 420, name: '单双排', gameMode: 'CLASSIC', mapId: 11, queueAvailability: 'Available' },
      { id: 830, name: '人机', mapId: 11, category: 'VersusAi', queueAvailability: 'Available' },
      { id: 1090, name: '云顶之弈', gameMode: 'TFT', queueAvailability: 'Available' },
      { id: 1700, name: '斗魂竞技场', gameMode: 'CHERRY', queueAvailability: 'Available' }
    ]
    const g = groupLobbyQueues(q, new Set([450, 420, 1090]))
    expect(g.map((x) => x.key)).toEqual(['aram', 'sr', 'tft', 'other'])
    expect(g[0].items.map((i) => [i.id, i.ok])).toEqual([
      [450, true],
      [2400, false]
    ])
    expect(g[1].items.map((i) => i.id)).toEqual([420])
    expect(groupLobbyQueues(null, null)).toEqual([])
  })
})
