import type { TftLineup } from './tencent-data'

/**
 * 「按手上的牌」（1.6.36 单视图）用到的小函数：选了什么就按什么算。
 */

/** 我的阵容（只有阵容码英雄）转成只有「成型」阶段的阵容，和腾讯阵容一起打分；id 前缀 mine: */
export function mineAsLineup(m: { id: string; name: string; heroIds: string[] }): TftLineup {
  return {
    id: `mine:${m.id}`,
    name: m.name,
    quality: '',
    season: '',
    version: '',
    updatedAt: '',
    needLevel: null,
    heroes: m.heroIds.map((heroId) => ({ heroId, equipment: [], star: 1, location: '' })),
    coreHeroIds: [],
    equipmentInfo: '',
    hexInfo: '',
    earlyRound: '',
    midRound: '',
    author: '',
    earlyHeroes: [],
    midHeroes: [],
    needLevelEarly: null,
    needLevelMid: null
  } as unknown as TftLineup
}

export const isMineLineupId = (id: string) => id.startsWith('mine:')

/**
 * 契合度百分比（只用于显示进度条）：
 * - 只选了棋子：已有 / 阵容英雄数
 * - 只选了装备：命中装备 / 选的装备数
 * - 都选了：棋子 70% + 装备 30%
 */
export function handFitPercent(input: {
  matchedHeroes: number
  lineupHeroes: number
  itemMatches: number
  pickedHeroes: number
  pickedItems: number
}) {
  const heroPart = input.lineupHeroes ? Math.min(1, input.matchedHeroes / input.lineupHeroes) : 0
  const itemPart = input.pickedItems ? Math.min(1, input.itemMatches / input.pickedItems) : 0
  let v: number
  if (input.pickedHeroes && input.pickedItems) v = heroPart * 0.7 + itemPart * 0.3
  else if (input.pickedHeroes) v = heroPart
  else v = itemPart
  return Math.round(v * 100)
}
