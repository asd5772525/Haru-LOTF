/**
 * 海克斯（大乱斗强化符文）× 装备搭配
 *
 * 两种关联：
 * 1. 点名：强化描述里直接写了装备名（如「升级：无尽之刃」「钢化你心」→ 心之钢），关联最强
 * 2. 属性契合：强化描述的关键词（攻击特效、暴击、法强、护盾…）和装备的类别一致
 *
 * 只按描述文字推断，不是统计数据；界面上要写明「按描述匹配」。
 */

export type SynergyTag =
  | 'onhit'
  | 'crit'
  | 'attackSpeed'
  | 'ad'
  | 'ap'
  | 'haste'
  | 'health'
  | 'resist'
  | 'heal'
  | 'shield'
  | 'lethality'
  | 'mana'
  | 'move'

export const SYNERGY_TAG_NAME: Record<SynergyTag, string> = {
  onhit: '攻击特效',
  crit: '暴击',
  attackSpeed: '攻速',
  ad: '攻击力',
  ap: '法强',
  haste: '技能急速',
  health: '生命值',
  resist: '双抗',
  heal: '治疗/吸血',
  shield: '护盾',
  lethality: '穿甲/法穿',
  mana: '法力',
  move: '移速'
}

const AUGMENT_TAG_WORDS: [SynergyTag, RegExp][] = [
  ['onhit', /攻击特效|OnHit/i],
  ['crit', /暴击/],
  ['attackSpeed', /攻击速度|攻速/],
  ['ad', /攻击力/],
  ['ap', /法术强度|法强/],
  ['haste', /技能急速|冷却时间/],
  ['health', /最大生命值|额外生命值|生命值上限/],
  ['resist', /护甲|魔法抗性|魔抗/],
  ['heal', /治疗|生命偷取|全能吸血|回复生命/],
  ['shield', /护盾/],
  ['lethality', /穿甲|护甲穿透|法术穿透|法穿/],
  ['mana', /法力/],
  ['move', /移动速度|移速/]
]

/** LCU items.json 的 categories → 标签 */
const ITEM_CATEGORY_TAGS: Record<string, SynergyTag[]> = {
  OnHit: ['onhit'],
  CriticalStrike: ['crit'],
  AttackSpeed: ['attackSpeed'],
  Damage: ['ad'],
  SpellDamage: ['ap'],
  AbilityHaste: ['haste'],
  CooldownReduction: ['haste'],
  Health: ['health'],
  Armor: ['resist'],
  SpellBlock: ['resist'],
  LifeSteal: ['heal'],
  SpellVamp: ['heal'],
  HealthRegen: ['heal'],
  ArmorPenetration: ['lethality'],
  MagicPenetration: ['lethality'],
  Mana: ['mana'],
  ManaRegen: ['mana'],
  NonbootsMovement: ['move']
}

/** 装备描述里的关键词（类别缺失时补充） */
const ITEM_DESC_WORDS: [SynergyTag, RegExp][] = [
  ['onhit', /攻击特效/],
  ['shield', /护盾/],
  ['heal', /治疗|全能吸血|生命偷取/]
]

export interface SynergyAugment {
  id: number
  name: string
  /** 描述（可含 HTML / 占位符） */
  desc: string
}

export interface SynergyItem {
  id: number
  name: string
  categories?: string[]
  description?: string
}

export function stripText(s: string) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{[^}]*\}\}/g, (m) => (/OnHit/i.test(m) ? '攻击特效' : ''))
    .replace(/%i:OnHit%/gi, '攻击特效')
    .replace(/@[^@]*@/g, '')
}

export function augmentTags(desc: string): SynergyTag[] {
  const text = stripText(desc)
  return AUGMENT_TAG_WORDS.filter(([, re]) => re.test(text)).map(([t]) => t)
}

export function itemTags(item: SynergyItem): SynergyTag[] {
  const tags = new Set<SynergyTag>()
  for (const c of item.categories ?? []) for (const t of ITEM_CATEGORY_TAGS[c] ?? []) tags.add(t)
  const desc = stripText(item.description ?? '')
  for (const [t, re] of ITEM_DESC_WORDS) if (re.test(desc)) tags.add(t)
  return [...tags]
}

/** 描述里点名的装备（名字至少 3 个字，避免「护手」这类误伤；长名字优先，去掉被包含的短名字） */
export function namedItems(desc: string, items: SynergyItem[]): number[] {
  const text = stripText(desc)
  const hits = items
    .filter((i) => i.name && i.name.length >= 3 && text.includes(i.name))
    .sort((a, b) => b.name.length - a.name.length)
  const out: SynergyItem[] = []
  for (const h of hits) {
    if (out.some((o) => o.name.includes(h.name) || o.id === h.id)) continue
    out.push(h)
  }
  return out.map((i) => i.id)
}

export interface AugmentSynergy {
  augmentId: number
  /** 描述点名的装备（任何装备） */
  named: number[]
  /** 属性契合：英雄常出装备里和强化同类的 */
  fits: { itemId: number; tags: SynergyTag[] }[]
  tags: SynergyTag[]
}

/**
 * 给定强化列表和英雄常出装备（按推荐顺序），算出每个强化能配哪些装备。
 * 属性契合只看英雄自己的常出装备（不推荐英雄不出的东西）；只取 2 个以上共同标签，或共同标签是特色标签（攻击特效 / 暴击 / 护盾）。
 */
export function augmentItemSynergies(
  augments: SynergyAugment[],
  allItems: SynergyItem[],
  championItemIds: number[]
): AugmentSynergy[] {
  const byId = new Map(allItems.map((i) => [i.id, i]))
  const pool = [...new Set(championItemIds)]
    .map((id) => byId.get(id))
    .filter((i): i is SynergyItem => !!i)
  const SIGNATURE = new Set<SynergyTag>(['onhit', 'crit', 'shield', 'lethality'])
  return augments.map((a) => {
    const tags = augmentTags(a.desc)
    const named = namedItems(a.desc, allItems)
    const fits = pool
      .filter((i) => !named.includes(i.id))
      .map((i) => {
        const it = itemTags(i)
        return { itemId: i.id, tags: tags.filter((t) => it.includes(t)) }
      })
      .filter((f) => f.tags.length >= 2 || f.tags.some((t) => SIGNATURE.has(t)))
      .slice(0, 4)
    return { augmentId: a.id, named, fits, tags }
  })
}

/** 「升级：XX」这类装备强化里，英雄本来就常出那件装备的 → 选到就赚 */
export function upgradeAugmentsForChampion(
  synergies: AugmentSynergy[],
  championItemIds: number[]
): { augmentId: number; itemIds: number[] }[] {
  const pool = new Set(championItemIds)
  return synergies
    .map((s) => ({ augmentId: s.augmentId, itemIds: s.named.filter((id) => pool.has(id)) }))
    .filter((s) => s.itemIds.length)
}

export interface AugmentPairing {
  /** 和本套出装搭配的装备（最多 3 件） */
  items: number[]
  /** 选到就赚：装备强化点名的正是英雄常出的装备 */
  hot: boolean
  /** 简短说明（悬停用） */
  why: string
}

/**
 * 1.6.45：海克斯推荐每一行右侧的「搭配装备」（原「搭配建议」卡并入行内）。
 * 选到就赚优先；否则描述点名的装备 + 英雄常出装备里属性契合的。没有搭配的强化不在结果里。
 */
export function pairAugmentsWithBuild(
  augments: SynergyAugment[],
  allItems: SynergyItem[],
  championItemIds: number[]
): Map<number, AugmentPairing> {
  const syn = augmentItemSynergies(augments, allItems, championItemIds)
  const hot = new Map(
    upgradeAugmentsForChampion(syn, championItemIds).map((u) => [u.augmentId, u.itemIds])
  )
  const out = new Map<number, AugmentPairing>()
  for (const s of syn) {
    const h = hot.get(s.augmentId)
    if (h) {
      out.set(s.augmentId, { items: h.slice(0, 3), hot: true, why: '选到就赚 · 常出这件' })
      continue
    }
    const items = [...new Set([...s.named, ...s.fits.map((f) => f.itemId)])].slice(0, 3)
    if (!items.length) continue
    const why = s.named.length
      ? '描述点名'
      : [...new Set(s.fits.flatMap((f) => f.tags))]
          .map((t) => SYNERGY_TAG_NAME[t])
          .slice(0, 2)
          .join(' · ')
    out.set(s.augmentId, { items, hot: false, why })
  }
  return out
}
