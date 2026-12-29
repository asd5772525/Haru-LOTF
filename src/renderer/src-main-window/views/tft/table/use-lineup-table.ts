import { type Ref, computed } from 'vue'

/**
 * 1.6.81 云顶阵容表格列宽（高分段 / 专家推荐共用）。
 *
 * 每一行是独立的 grid，所以列宽必须是确定值才能上下对齐：头像列宽 = 所有行里最宽那一行的头像总宽，
 * 阵容名列吃掉剩下的空间。放不下时按顺序降级：先缩头像 32→28，再收核心装备、核心羁绊列，
 * 最后头像 24（仍放不下就截断头像列，绝不换行、不撑破表格）。
 */
export interface LineupTableOpts {
  /** 列表区内容宽度（不含页面左右内边距） */
  width: Ref<number>
  /** 每行头像：返回各头像是否主 C（主 C 头像宽 +4） */
  rows: Ref<boolean[][]>
  /** 阵容名后面、头像列之后插入的固定列（如高分段的 均名 / 前四 / 吃鸡），单位 px */
  extra?: number[]
  /** 阵容名列最小宽度（专家推荐名字长，给大一点） */
  nameMin?: number
  /** 密度缩放（紧凑模式 0.8） */
  scale?: Ref<number>
}

const TIER_W = 52
const ACT_W = 118
const TRAITS_W = 156
const ITEMS_W = 100
const GAP = 10
const PAD = 24
const AV_GAP = 4

export function useLineupTable(o: LineupTableOpts) {
  const extra = o.extra ?? []
  const NAME_MIN = o.nameMin ?? 150
  const heroW = (av: number) => {
    let max = 0
    for (const r of o.rows.value) {
      const w = r.reduce((s, carry) => s + av + (carry ? 4 : 0), 0) + AV_GAP * Math.max(0, r.length - 1)
      if (w > max) max = w
    }
    return max
  }

  const layout = computed(() => {
    const s = o.scale?.value ?? 1
    const inner = o.width.value - PAD
    const extraW = extra.reduce((a, b) => a + b, 0)
    const tries: [number, boolean, boolean][] = [
      [32, true, true],
      [28, true, true],
      [32, true, false],
      [28, true, false],
      [32, false, false],
      [28, false, false],
      [24, false, false]
    ]
    let pick = tries[tries.length - 1]
    for (const t of tries) {
      const [av, traits, items] = t
      const cols = 4 + extra.length + (traits ? 1 : 0) + (items ? 1 : 0)
      const need =
        TIER_W +
        NAME_MIN +
        heroW(Math.round(av * s)) +
        extraW +
        (traits ? TRAITS_W : 0) +
        (items ? ITEMS_W : 0) +
        ACT_W +
        GAP * (cols - 1)
      if (need <= inner) {
        pick = t
        break
      }
    }
    const [av0, traits, items] = pick
    const av = Math.round(av0 * s)
    const fixedOther =
      TIER_W + NAME_MIN + extraW + (traits ? TRAITS_W : 0) + (items ? ITEMS_W : 0) + ACT_W
    const cols = 4 + extra.length + (traits ? 1 : 0) + (items ? 1 : 0)
    // 实在放不下时头像列截断（overflow hidden），不把表格撑出横向滚动
    const hw = Math.max(0, Math.min(heroW(av), inner - fixedOther - GAP * (cols - 1)))
    const tpl = [
      `${TIER_W}px`,
      `minmax(${NAME_MIN}px, 1fr)`,
      `${hw}px`,
      ...extra.map((x) => `${x}px`),
      ...(traits ? [`${TRAITS_W}px`] : []),
      ...(items ? [`${ITEMS_W}px`] : []),
      `${ACT_W}px`
    ].join(' ')
    return { av, traits, items, style: { gridTemplateColumns: tpl } }
  })

  return {
    avatarSize: computed(() => layout.value.av),
    showTraits: computed(() => layout.value.traits),
    showItems: computed(() => layout.value.items),
    gridStyle: computed(() => layout.value.style)
  }
}
