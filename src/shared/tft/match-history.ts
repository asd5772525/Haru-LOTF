/**
 * 云顶战绩：读取客户端本地接口
 *   /lol-match-history/v1/products/tft/{puuid}/matches?begin=0&count=N
 * 只读自己的历史对局，打完一局后客户端会把新对局写进来。
 */

export const tftMatchHistoryPath = (puuid: string, count = 20) =>
  `/lol-match-history/v1/products/tft/${puuid}/matches?begin=0&count=${count}`

export interface TftHistoryUnit {
  /** 客户端里的英雄 ID，如 TFT19_Ahri */
  characterId: string
  key: string
  star: number
  rarity: number
  items: string[]
}

export interface TftHistoryTrait {
  name: string
  key: string
  units: number
  /** 0 未激活，1 铜 2 银 3 金 4 彩 */
  style: number
}

export interface TftHistoryGame {
  matchId: string
  at: number
  durationSec: number
  queueId: number
  setNumber: number
  gameType: string
  placement: number
  level: number
  lastRound: number
  goldLeft: number
  units: TftHistoryUnit[]
  traits: TftHistoryTrait[]
}

export interface TftHistorySummary {
  games: number
  avgPlacement: number
  top4Rate: number
  firstRate: number
  /** 最近常玩的激活羁绊（按局数） */
  topTraits: { key: string; name: string; games: number; avgPlacement: number }[]
}

/** 去掉版本前缀与数字，用于和腾讯资料库的英雄/羁绊对上号：TFT19_Ahri / DA_19_Ahri → ahri */
export function tftKey(id: string) {
  const raw = String(id ?? '')
  const last = raw.includes('_') ? raw.slice(raw.lastIndexOf('_') + 1) : raw
  return last.replace(/\d+/g, '').toLowerCase()
}

export function parseTftMatchHistory(raw: any, puuid: string): TftHistoryGame[] {
  const games: any[] = Array.isArray(raw?.games) ? raw.games : []
  const out: TftHistoryGame[] = []

  for (const g of games) {
    const info = g?.json ?? g
    const participants: any[] = Array.isArray(info?.participants) ? info.participants : []
    const me = participants.find((p) => p?.puuid === puuid)
    if (!me) continue

    out.push({
      matchId: String(g?.metadata?.match_id ?? info?.gameId ?? info?.game_id ?? ''),
      at: Number(info?.game_datetime) || 0,
      durationSec: Math.round(Number(info?.game_length) || 0),
      queueId: Number(info?.queue_id ?? info?.queueId) || 0,
      setNumber: Number(info?.tft_set_number) || 0,
      gameType: String(info?.tft_game_type ?? ''),
      placement: Number(me.placement) || 0,
      level: Number(me.level) || 0,
      lastRound: Number(me.last_round) || 0,
      goldLeft: Number(me.gold_left) || 0,
      units: (Array.isArray(me.units) ? me.units : []).map((u: any) => ({
        characterId: String(u.character_id ?? ''),
        key: tftKey(u.character_id),
        star: Number(u.tier) || 1,
        rarity: Number(u.rarity) || 0,
        items: (u.itemNames ?? u.items ?? []).map(String)
      })),
      traits: (Array.isArray(me.traits) ? me.traits : [])
        .map((t: any) => ({
          name: String(t.name ?? ''),
          key: tftKey(t.name),
          units: Number(t.num_units) || 0,
          style: Number(t.style) || 0
        }))
        .filter((t: TftHistoryTrait) => t.style > 0)
        .sort((a: TftHistoryTrait, b: TftHistoryTrait) => b.style - a.style || b.units - a.units)
    })
  }

  return out.sort((a, b) => b.at - a.at)
}

/** 只统计有名次的普通对局（排除双人模式等名次口径不同的） */
export function summarizeTftHistory(games: TftHistoryGame[]): TftHistorySummary {
  const valid = games.filter((g) => g.placement >= 1 && g.placement <= 8)
  const n = valid.length
  const traitMap = new Map<string, { name: string; games: number; sum: number }>()

  for (const g of valid) {
    // 每局只看最主要的两个羁绊
    for (const t of g.traits.slice(0, 2)) {
      const cur = traitMap.get(t.key) ?? { name: t.name, games: 0, sum: 0 }
      cur.games++
      cur.sum += g.placement
      traitMap.set(t.key, cur)
    }
  }

  return {
    games: n,
    avgPlacement: n ? valid.reduce((s, g) => s + g.placement, 0) / n : 0,
    top4Rate: n ? valid.filter((g) => g.placement <= 4).length / n : 0,
    firstRate: n ? valid.filter((g) => g.placement === 1).length / n : 0,
    topTraits: [...traitMap.entries()]
      .map(([key, v]) => ({ key, name: v.name, games: v.games, avgPlacement: v.sum / v.games }))
      .sort((a, b) => b.games - a.games || a.avgPlacement - b.avgPlacement)
      .slice(0, 6)
  }
}
