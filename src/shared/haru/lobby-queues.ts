/**
 * 1.6.89：房间工具的模式列表。只看客户端当前开放（queueAvailability = Available）的队列，
 * 去掉自定义 / 人机 / 教程，按玩法分组；不满足条件的（eligible 里没有）也列出来但标灰。
 */
export interface LobbyQueueLike {
  id: number
  name?: string
  shortName?: string
  description?: string
  type?: string
  gameMode?: string
  mapId?: number
  queueAvailability?: string
  isCustom?: boolean
  category?: string
}

export interface LobbyQueueGroup {
  key: string
  label: string
  note?: string
  items: { id: number; name: string; ok: boolean; mapId?: number; gameMode?: string }[]
}

const GROUPS: {
  key: string
  label: string
  note?: string
  test: (q: LobbyQueueLike) => boolean
}[] = [
  {
    key: 'aram',
    label: '大乱斗',
    test: (q) => q.gameMode === 'ARAM' || q.gameMode === 'KIWI' || q.mapId === 12
  },
  {
    key: 'sr',
    label: '召唤师峡谷',
    test: (q) => q.mapId === 11
  },
  {
    key: 'tft',
    label: '云顶之弈',
    note: '开着云顶客户端时直接在云顶里建房',
    test: (q) => q.gameMode === 'TFT'
  },
  { key: 'other', label: '轮换 / 其他', test: () => true }
]

export function groupLobbyQueues(
  queues: LobbyQueueLike[] | null | undefined,
  eligible: Set<number> | null
): LobbyQueueGroup[] {
  const open = (queues ?? []).filter(
    (q) =>
      q &&
      typeof q.id === 'number' &&
      q.queueAvailability === 'Available' &&
      !q.isCustom &&
      q.category !== 'VersusAi' &&
      q.category !== 'Custom' &&
      !/TUTORIAL|BOT/i.test(q.type ?? '')
  )
  const used = new Set<number>()
  const out: LobbyQueueGroup[] = []
  for (const g of GROUPS) {
    const items = open
      .filter((q) => !used.has(q.id) && g.test(q))
      .map((q) => {
        used.add(q.id)
        const ok = eligible === null || eligible.has(q.id)
        return {
          id: q.id,
          name: (q.name || q.shortName || `队列 ${q.id}`).trim(),
          ok,
          mapId: q.mapId,
          gameMode: q.gameMode
        }
      })
      .sort((a, b) => Number(b.ok) - Number(a.ok) || a.id - b.id)
    if (items.length) out.push({ key: g.key, label: g.label, note: g.note, items })
  }
  return out
}
