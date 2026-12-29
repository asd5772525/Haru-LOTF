/**
 * 1.6.69：指挥台「城邦」主题；1.6.80 拆成数据驱动：
 *   - themes/<key>.ts：每个主题一个文件（布局、配色、物件、叫法、专属模块、出身英雄、角饰、氛围件）
 *   - themes/index.ts：注册表（顺序 = 按日期轮换的顺序）
 *   - modules/<kind>.ts：每种专属模块（征服进度、心境、篝火、风沙沙漏……）一个文件
 * 这里只放纯函数（可测），渲染在 views/hub/Hub.vue 和 views/hub/parts/*。
 */
import type { HubRecord } from '../hub'
import { MODULES } from './modules'
import { moduleCtx } from './modules/util'
import { THEME_LIST } from './themes'
import type {
  AssetRole,
  AtmosKind,
  Decor,
  ModuleKind,
  ModuleView,
  RegionTheme as RegionThemeOf
} from './types'

export * from './types'
export * from './comp'
export { MODULES } from './modules'

export type RegionKey = (typeof THEME_LIST)[number]['key']
export type RegionTheme = RegionThemeOf<RegionKey>

export const REGION_KEYS = THEME_LIST.map((t) => t.key) as readonly RegionKey[]

export const REGION_THEMES = Object.fromEntries(THEME_LIST.map((t) => [t.key, t])) as Record<
  RegionKey,
  RegionTheme
>

const CHAMPION_REGION = new Map<number, RegionKey>()
for (const t of THEME_LIST) for (const id of t.champions) CHAMPION_REGION.set(id, t.key)

/** 英雄出身城邦（来自官方宇宙站阵营；1.6.79：无阵营的英雄归「符文之地 · 无归属」） */
export function championRegion(id: number | null | undefined): RegionKey | null {
  return (id && CHAMPION_REGION.get(id)) || null
}

/** 没有英雄可依据时：按日期轮换（同一天固定一个城邦） */
export function dailyRegion(ts: number): RegionKey {
  const d = new Date(ts)
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  return REGION_KEYS[((day % REGION_KEYS.length) + REGION_KEYS.length) % REGION_KEYS.length]
}

export const isRegionKey = (v: unknown): v is RegionKey => REGION_KEYS.includes(v as RegionKey)

/**
 * 1.6.82 城邦规则（用户 2026-12-29）：城邦 = 「拿到的英雄」的出身（大乱斗分到 / 选人锁定的英雄）。
 * 拿到新英雄之前一直保持（跨会话，存本机设置）；第一次打开 = 符文之地；云顶没有英雄，保持上一次。
 * 不认识的英雄（新英雄、无阵营）= 符文之地。
 */
export function obtainedRegion(championId: number | null | undefined): RegionKey | null {
  if (!championId || championId <= 0) return null
  return championRegion(championId) ?? 'runeterra'
}

/** 选城邦：手动指定 > 当前拿到的英雄出身 > 存下来的城邦 > 符文之地 */
export function pickRegion(opts: {
  manual?: string | null
  championId?: number | null
  last?: string | null
  /** 1.6.82 起不再按日期轮换，保留参数只为兼容旧调用 */
  now?: number
}): RegionKey {
  if (isRegionKey(opts.manual)) return opts.manual
  const byChamp = obtainedRegion(opts.championId)
  if (byChamp) return byChamp
  if (isRegionKey(opts.last)) return opts.last
  return 'runeterra'
}

/** 要存下来的城邦：拿到英雄时 = 它的出身；没拿到（云顶 / 大厅）= 保持原来存的 */
export function regionToSave(championId: number | null | undefined, saved: string | null) {
  return obtainedRegion(championId) ?? (isRegionKey(saved) ? saved : null)
}

const ASSET_ROLES: Record<AssetRole, string> = {
  crest: '01',
  gate: '04',
  corner: '09',
  flag: '10',
  banner: '11',
  seal: '12'
}
export function roleAsset(theme: RegionThemeOf, role: AssetRole) {
  return theme.roles?.[role] ?? ASSET_ROLES[role]
}

// ===== 1.6.79 城邦角饰 + 指挥台氛围件 =====

/** 面板角饰素材名（assets/hub/corners/<名>.webp） */
export function cornerAsset(key: RegionKey): string {
  const c = REGION_THEMES[key]?.corner
  if (c === 'city') return key
  return c === 'laurel' ? 'laurel' : 'gold'
}

/**
 * 氛围件摆放（舞台像素）：围着中央传送门（layout.gate）摆，
 * 布局不同的城邦也不会压到面板；没有传送门时只放雾带。
 */
export function atmosDecor(theme: RegionThemeOf): (Decor & { a: AtmosKind })[] {
  const kinds = theme.atmos ?? []
  const g = theme.layout.gate
  const out: (Decor & { a: AtmosKind })[] = []
  for (const k of kinds) {
    if (k === 'fog') out.push({ a: k, x: 0, y: 540, w: 1280, z: 1, o: 0.4 })
    if (!g) continue
    const cx = g.x + g.w / 2
    if (k === 'arch') out.push({ a: k, x: Math.round(cx - 200), y: g.y - 32, w: 400, z: 2, o: 0.8 })
    if (k === 'motes')
      out.push({ a: k, x: Math.round(cx - 210), y: g.y + 80, w: 420, z: 2, o: 0.55 })
    if (k === 'brazier') {
      const y = g.y + g.h - 170
      out.push({ a: k, x: g.x - 80, y, w: 84, z: 2 })
      out.push({ a: k, x: g.x + g.w - 4, y, w: 84, z: 2, flip: true })
    }
  }
  return out
}

/** 城邦专属模块（每种的算法见 modules/<kind>.ts） */
export function regionModule(kind: ModuleKind, record: HubRecord, now: number): ModuleView {
  return MODULES[kind](moduleCtx(record, now))
}

/** 底部「战记」一句话 */
export function storyLine(theme: RegionThemeOf, record: HubRecord) {
  const n = Math.max(1, Math.floor(record.wins / 3) + 1)
  const head = `${theme.story.title} · 第${n}${theme.story.unit}`
  if (!record.total) return { head, title: theme.story.subtitle, text: '新的篇章即将开始' }
  const s = record.streak
  const tail = s >= 2 ? `，已连胜 ${s} 场` : s <= -2 ? `，${-s} 连败后蓄势待发` : ''
  return {
    head,
    title: theme.story.subtitle,
    text: `近 ${record.total} 场 ${record.wins} 胜${tail}`
  }
}

/** 主题用到的素材编号（打包按需加载） */
export function themeAssets(theme: RegionThemeOf) {
  const set = new Set<string>(
    (Object.keys(ASSET_ROLES) as AssetRole[]).map((r) => roleAsset(theme, r))
  )
  for (const d of theme.decor) set.add(d.a)
  return [...set]
}
