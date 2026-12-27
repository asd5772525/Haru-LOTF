/**
 * 1.6.40：一个英雄的多套出装（流派）。
 *
 * 数据源本身就有多套核心三件（掌盟 itemcore_json 前 10 套、OP.GG core_items），
 * 例如厄运小姐：黯炎火炬 + 兰德里 + 影焰（AP）和 收集者 + 无尽 + 多米尼克（AD 暴击）。
 * 这里把每套核心按装备属性分类（AP / 暴击 / 攻速特效 / 穿甲 / 战士 / 坦克），
 * 同一流派、核心有 2 件以上相同的合并成一套（取出场最高的作主核心，其余作「同流派其它核心」），
 * 按出场（合并后的出场之和）排序，再给每套配鞋、出门装、后期可选、完整六神。
 *
 * 分类只依赖装备的 tags / categories（Data Dragon 的 tags 与 LCU items.json 的 categories 同名），纯函数。
 */

export type ItemClass = 'ap' | 'crit' | 'onhit' | 'lethality' | 'bruiser' | 'tank' | 'ad'

export type TagsOf = (id: number) => readonly string[] | null | undefined

/** 单件装备 → 流派；鞋、消耗品、没属性的返回 null */
export function itemClassOf(tags: readonly string[] | null | undefined): ItemClass | null {
  if (!tags || !tags.length) return null
  const t = new Set(tags)
  if (t.has('Boots') || t.has('Consumable') || t.has('Trinket')) return null
  const dmg = t.has('Damage')
  const ap = t.has('SpellDamage')
  const as = t.has('AttackSpeed')
  const crit = t.has('CriticalStrike')
  const onhit = t.has('OnHit')
  const pen = t.has('ArmorPenetration')
  const hp = t.has('Health')
  const def = t.has('Armor') || t.has('SpellBlock')
  if (crit) return 'crit'
  // 攻速 + 特效（含鬼索 / 纳什 / 电刃这类混伤攻速装）
  if (as && onhit) return 'onhit'
  if (ap) return 'ap'
  if (as) return 'onhit'
  if (dmg && pen && !onhit && !t.has('Mana')) return 'lethality'
  if (dmg && (hp || def)) return 'bruiser'
  if (dmg) return 'ad'
  if (hp || def) return 'tank'
  return null
}

/** 这件装备是「对坦」类（百分比穿甲 / 穿魔 / 按生命值伤害） */
const ANTI_TANK_FAMILIES = new Set([3036, 6694, 3153, 3135, 4645, 3302, 3033])

export const VARIANT_LABEL: Record<ItemClass, string> = {
  ap: 'AP 法强',
  crit: 'AD 暴击',
  onhit: '攻速特效',
  lethality: 'AD 穿甲',
  bruiser: '战士',
  tank: '坦克',
  ad: 'AD'
}

/** 流派之间哪些单件装备可以当后期可选 */
const COMPATIBLE: Record<ItemClass, ItemClass[]> = {
  ap: ['ap', 'tank'],
  crit: ['crit', 'ad', 'onhit', 'lethality'],
  onhit: ['onhit', 'crit', 'ad', 'bruiser', 'ap'],
  lethality: ['lethality', 'ad', 'crit', 'bruiser'],
  bruiser: ['bruiser', 'tank', 'ad', 'lethality'],
  tank: ['tank', 'bruiser', 'ap'],
  ad: ['ad', 'crit', 'lethality', 'bruiser', 'onhit']
}

export const isCompatible = (variant: ItemClass, item: ItemClass | null) =>
  item === null || COMPATIBLE[variant].includes(item)

/**
 * 一套装备（核心三件 / 六神）→ 流派。
 * 计数后：AP ≥ 2 或 AP 最多 → AP；暴击 ≥ 2 → 暴击；否则取件数最多的（同数按 暴击 > 攻速 > 穿甲 > 战士 > AD > 坦克 > AP）。
 */
export function classifyBuild(
  ids: readonly number[],
  tagsOf: TagsOf
): { kind: ItemClass; antiTank: boolean; strength: number } | null {
  const count: Record<ItemClass, number> = {
    ap: 0,
    crit: 0,
    onhit: 0,
    lethality: 0,
    bruiser: 0,
    tank: 0,
    ad: 0
  }
  let n = 0
  let antiTank = false
  for (const id of ids) {
    const c = itemClassOf(tagsOf(id))
    if (!c) continue
    count[c] += 1
    n += 1
    if (ANTI_TANK_FAMILIES.has(id >= 100000 ? id % 10000 : id)) antiTank = true
  }
  if (!n) return null
  if (count.ap >= 2) return { kind: 'ap', antiTank, strength: count.ap }
  if (count.crit >= 2) return { kind: 'crit', antiTank, strength: count.crit }
  const order: ItemClass[] = ['crit', 'onhit', 'lethality', 'bruiser', 'ad', 'tank', 'ap']
  let best: ItemClass = order[0]
  for (const c of order) if (count[c] > count[best]) best = c
  return { kind: best, antiTank, strength: count[best] }
}

// ===== 多套出装 =====

export interface VariantPick {
  id: number
  winRate: number | null
  pickRate: number | null
}

export interface VariantCombo {
  ids: number[]
  winRate: number
  pickRate: number
}

export interface VariantInput {
  /** 核心三件（按出场排好的原始顺序） */
  cores: VariantCombo[]
  /** 完整六神（可空） */
  fulls?: VariantCombo[]
  /** 单件装备统计（后期可选） */
  singles: VariantPick[]
  /** 鞋（按出场排好） */
  shoes: VariantPick[]
  /** 出门装组合（按出场排好，可空） */
  starters?: VariantCombo[]
}

export interface BuildVariant {
  key: string
  kind: ItemClass
  /** 「AD 暴击」「AP 法强」「AD 暴击 · 对坦」 */
  label: string
  antiTank: boolean
  /** 合并后的出场之和（排序用） */
  popularity: number
  /** 主核心 */
  core: VariantCombo
  /** 同流派其它核心 */
  altCores: VariantCombo[]
  fulls: VariantCombo[]
  shoes: VariantPick[]
  starter: VariantCombo | null
  /** 后期可选：同流派可用的单件，按胜率 */
  late: VariantPick[]
}

export interface VariantOptions {
  tagsOf: TagsOf
  isBoots?: (id: number) => boolean
  /** 最多几套（默认 3） */
  max?: number
  /** 出场低于最高一套的这个比例就不要（默认 0.08） */
  minShare?: number
  /** 成装判断（后期可选里不放小件）；不给就不过滤 */
  isFinished?: (id: number) => boolean
  lateLimit?: number
}

const overlap = (a: readonly number[], b: readonly number[]) =>
  a.filter((x) => b.includes(x)).length

const SHOE_HINT: Record<ItemClass, string[]> = {
  ap: ['MagicPenetration', 'CooldownReduction', 'AbilityHaste'],
  crit: ['AttackSpeed'],
  onhit: ['AttackSpeed'],
  lethality: ['CooldownReduction', 'AbilityHaste', 'Armor', 'ArmorPenetration'],
  bruiser: ['Armor', 'SpellBlock', 'Tenacity'],
  tank: ['Armor', 'SpellBlock', 'Tenacity'],
  ad: ['AttackSpeed', 'Armor']
}

export function buildVariants(input: VariantInput, opts: VariantOptions): BuildVariant[] {
  const max = Math.max(1, opts.max ?? 3)
  const minShare = opts.minShare ?? 0.08
  const lateLimit = opts.lateLimit ?? 6
  const isBoots = (id: number) =>
    !!opts.isBoots?.(id) ||
    !!opts.tagsOf(id)?.includes('Boots') ||
    input.shoes.some((s) => s.id === id)

  // 1. 分类 + 合并近似的核心
  type G = {
    kind: ItemClass
    antiTank: boolean
    core: VariantCombo
    alts: VariantCombo[]
    pop: number
  }
  const groups: G[] = []
  for (const raw of input.cores) {
    const ids = raw.ids.filter((id) => !isBoots(id))
    if (!ids.length) continue
    const combo = { ...raw, ids }
    const cls = classifyBuild(ids, opts.tagsOf)
    if (!cls) continue
    const need = Math.min(2, ids.length)
    // 同流派、共用 2 件 → 合并；流派不明显（三件各一类）的，和任何共用 2 件的合并
    const same =
      groups.find((g) => g.kind === cls.kind && overlap(g.core.ids, ids) >= need) ??
      (cls.strength < 2 ? groups.find((g) => overlap(g.core.ids, ids) >= need) : undefined)
    if (same) {
      // 同一组三件只是顺序不同也算同一套
      same.alts.push(combo)
      same.pop += combo.pickRate
      continue
    }
    groups.push({
      kind: cls.kind,
      antiTank: cls.antiTank,
      core: combo,
      alts: [],
      pop: combo.pickRate
    })
  }
  if (!groups.length) return []

  groups.sort((a, b) => b.pop - a.pop || b.core.winRate - a.core.winRate)
  const top = groups[0].pop
  const kept = groups.filter((g, i) => i === 0 || g.pop >= top * minShare).slice(0, max)

  // 2. 标题：同一流派出现两次时第二套加区分（有对坦装备写「对坦」，否则写序号）
  const labelCount = new Map<ItemClass, number>()
  const out: BuildVariant[] = []
  for (const g of kept) {
    const n = (labelCount.get(g.kind) ?? 0) + 1
    labelCount.set(g.kind, n)
    let label = VARIANT_LABEL[g.kind]
    if (n > 1) {
      const firstAnti = out.find((v) => v.kind === g.kind)?.antiTank
      label += g.antiTank && !firstAnti ? ' · 对坦' : ` ${n}`
    }

    const fulls = (input.fulls ?? []).filter(
      (f) => overlap(f.ids, g.core.ids) >= Math.min(2, g.core.ids.length)
    )
    // 鞋：六神里出现过的优先，其次按属性匹配，最后按出场
    const fullShoes = new Map<number, number>()
    for (const f of fulls)
      for (const id of f.ids.filter(isBoots))
        fullShoes.set(id, (fullShoes.get(id) ?? 0) + f.pickRate)
    const hint = SHOE_HINT[g.kind]
    const hintOf = (s: VariantPick) =>
      (opts.tagsOf(s.id) ?? []).some((t) => hint.includes(t)) ? 1 : 0
    const shoeList: VariantPick[] = [
      ...input.shoes,
      ...[...fullShoes.keys()]
        .filter((id) => !input.shoes.some((s) => s.id === id))
        .map((id) => ({ id, winRate: null, pickRate: null }))
    ]
    const shoes = shoeList
      .map((s, i) => ({ s, i, full: fullShoes.get(s.id) ?? 0, h: hintOf(s) }))
      .sort((a, b) => b.full - a.full || b.h - a.h || a.i - b.i)
      .map((x) => x.s)
      .slice(0, 3)

    const starter =
      (input.starters ?? []).find((st) =>
        st.ids.every((id) => isCompatible(g.kind, itemClassOf(opts.tagsOf(id))))
      ) ??
      input.starters?.[0] ??
      null

    const used = new Set(g.core.ids)
    const fromFull = new Set(fulls.flatMap((f) => f.ids))
    const late = input.singles
      .filter(
        (p) => !used.has(p.id) && !isBoots(p.id) && (!opts.isFinished || opts.isFinished(p.id))
      )
      .filter((p) => fromFull.has(p.id) || isCompatible(g.kind, itemClassOf(opts.tagsOf(p.id))))
      // 别的流派的「核心装」（比如 AD 套里的兰德里）不要
      .filter((p) => itemClassOf(opts.tagsOf(p.id)) !== null || fromFull.has(p.id))
      .sort((a, b) => (b.winRate ?? -1) - (a.winRate ?? -1))
      .slice(0, lateLimit)

    out.push({
      key: `${g.kind}-${g.core.ids.join('-')}`,
      kind: g.kind,
      label,
      antiTank: g.antiTank,
      popularity: g.pop,
      core: g.core,
      altCores: g.alts.slice(0, 3),
      fulls: fulls.slice(0, 2),
      shoes,
      starter,
      late
    })
  }
  return out
}
