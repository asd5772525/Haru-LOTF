/**
 * 云顶之弈商店概率 / 追三计算（纯计算，可单测）
 *
 * 默认数值为 Set 19（2026-12）公开资料：商店各费率按等级、每张卡的卡池数量 30/25/18/10/9。
 * 赛季变动时界面里可以手动改。
 */

export const SHOP_SLOTS = 5
export const ROLL_COST = 2

/** 等级 1..11 → [1费,2费,3费,4费,5费] 百分比 */
export const DEFAULT_SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
  1: [100, 0, 0, 0, 0],
  2: [100, 0, 0, 0, 0],
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0],
  7: [16, 30, 43, 10, 1],
  8: [15, 20, 32, 30, 3],
  9: [10, 17, 25, 33, 15],
  10: [5, 10, 20, 40, 25],
  11: [1, 2, 12, 50, 35]
}

/** 每个英雄在公共卡池里的张数，下标 = 费用 */
export const DEFAULT_POOL_SIZE: Record<number, number> = { 1: 30, 2: 25, 3: 18, 4: 10, 5: 9 }

export interface RollInput {
  level: number
  /** 1..5 */
  cost: number
  /** 我已有几张（按一星计：二星=3，三星=9） */
  owned: number
  /** 别人手里/场上已拿走几张 */
  takenByOthers: number
  /** 同费用其他英雄被拿走的总张数（会让目标卡更容易出现） */
  sameCostTakenOthers: number
  /** 该费用的英雄种类数 */
  distinctChampions: number
  /** 还剩多少金币用来刷 */
  gold: number
  /** 目标总张数，3=二星，9=三星 */
  target: number
  odds?: Record<number, number[]>
  poolSize?: Record<number, number>
}

export interface RollResult {
  /** 卡池里该英雄还剩几张 */
  remaining: number
  /** 还需要几张 */
  needed: number
  /** 卡池里还剩的张数够不够凑满 */
  possible: boolean
  /** 单个商店格子出现目标英雄的概率 */
  slotChance: number
  /** 刷一次（5 格）至少出现一张的概率 */
  perRollChance: number
  /** 用全部金币刷完达成目标的概率（0..1） */
  successChance: number
  /** 平均每张需要的金币（只算刷新费，按当前卡池） */
  goldPerCopy: number
  /** 达成目标的期望刷新金币（不含买卡钱），无法达成为 Infinity */
  expectedGold: number
}

function clampInt(v: number, min: number, max: number) {
  if (!Number.isFinite(v)) return min
  return Math.min(max, Math.max(min, Math.floor(v)))
}

export function slotProbability(costOdds: number, remaining: number, totalRemainingOfCost: number) {
  if (remaining <= 0 || totalRemainingOfCost <= 0 || costOdds <= 0) return 0
  return (costOdds / 100) * (remaining / totalRemainingOfCost)
}

export function calculateRoll(input: RollInput): RollResult {
  const odds = input.odds ?? DEFAULT_SHOP_ODDS
  const pool = input.poolSize ?? DEFAULT_POOL_SIZE
  const cost = clampInt(input.cost, 1, 5)
  const level = clampInt(input.level, 1, 11)
  const perChampion = pool[cost] ?? 0
  const distinct = Math.max(1, clampInt(input.distinctChampions, 1, 999))
  const owned = clampInt(input.owned, 0, 99)
  const taken = clampInt(input.takenByOthers, 0, 99)
  const target = clampInt(input.target, 1, 99)
  const gold = clampInt(input.gold, 0, 9999)

  const remaining = Math.max(0, perChampion - owned - taken)
  const needed = Math.max(0, target - owned)
  const totalOfCost = Math.max(
    0,
    perChampion * distinct - owned - taken - clampInt(input.sameCostTakenOthers, 0, 9999)
  )
  const costOdds = odds[level]?.[cost - 1] ?? 0

  const pAt = (got: number) =>
    slotProbability(costOdds, remaining - got, Math.max(remaining - got, totalOfCost - got))

  const slotChance = pAt(0)
  const perRollChance = 1 - Math.pow(1 - slotChance, SHOP_SLOTS)
  const possible = needed <= remaining

  if (needed === 0) {
    return {
      remaining,
      needed,
      possible: true,
      slotChance,
      perRollChance,
      successChance: 1,
      goldPerCopy: slotChance > 0 ? ROLL_COST / (slotChance * SHOP_SLOTS) : Infinity,
      expectedGold: 0
    }
  }

  // 期望金币：每拿到一张后卡池变化，逐张累加 1/(5p) 次刷新
  let expectedGold = 0
  for (let got = 0; got < needed; got++) {
    const p = pAt(got)
    if (p <= 0) {
      expectedGold = Infinity
      break
    }
    expectedGold += ROLL_COST / (1 - Math.pow(1 - p, SHOP_SLOTS))
  }
  // 上面是“每次刷新至少一张”的上界，换成按格期望更贴近：取两者较小值修正
  let expectedBySlot = 0
  for (let got = 0; got < needed; got++) {
    const p = pAt(got)
    if (p <= 0) {
      expectedBySlot = Infinity
      break
    }
    expectedBySlot += ROLL_COST / (p * SHOP_SLOTS)
  }
  expectedGold = Math.min(expectedGold, expectedBySlot)

  // 成功率：动态规划，状态 = 已拿到几张；每次刷新 5 格逐格判定，拿到即买
  const rolls = Math.floor(gold / ROLL_COST)
  let dist = new Array(needed + 1).fill(0)
  dist[0] = 1
  for (let r = 0; r < rolls; r++) {
    for (let s = 0; s < SHOP_SLOTS; s++) {
      const next = new Array(needed + 1).fill(0)
      for (let got = 0; got <= needed; got++) {
        const pr = dist[got]
        if (pr === 0) continue
        if (got === needed) {
          next[got] += pr
          continue
        }
        const p = pAt(got)
        next[got + 1] += pr * p
        next[got] += pr * (1 - p)
      }
      dist = next
    }
  }

  return {
    remaining,
    needed,
    possible,
    slotChance,
    perRollChance,
    successChance: possible ? dist[needed] : 0,
    goldPerCopy: slotChance > 0 ? ROLL_COST / (slotChance * SHOP_SLOTS) : Infinity,
    expectedGold: possible ? expectedGold : Infinity
  }
}

/** 追三判断：卡池剩余 + 自己已有 是否 ≥ 9 */
export function canThreeStar(
  cost: number,
  owned: number,
  takenByOthers: number,
  poolSize = DEFAULT_POOL_SIZE
) {
  const per = poolSize[cost] ?? 0
  return per - takenByOthers >= 9 && owned + Math.max(0, per - owned - takenByOthers) >= 9
}
