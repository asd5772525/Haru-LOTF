/**
 * 1.6.80：城邦主题的类型。每个主题一个文件（themes/<key>.ts），注册在 themes/index.ts。
 *
 * 坐标系：设计稿舞台 1280×760（像素），渲染时整体等比缩放到窗口里，所以不会溢出。
 */

export type HubSlot =
  'banner' | 'record' | 'skins' | 'module' | 'modes' | 'gate' | 'top5' | 'log' | 'friends' | 'strip'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** 场景物件：素材编号（用户素材包里的序号，main = 主图），位置为舞台像素 */
export interface Decor {
  a: string
  x: number
  y: number
  w: number
  z?: number
  flip?: boolean
  o?: number
}

export type ModuleKind =
  | 'calm'
  | 'campfire'
  | 'hourglass'
  | 'efficiency'
  | 'pressure'
  | 'bounty'
  | 'honor'
  | 'conquest'
  | 'souls'
  | 'stars'
  | 'evolve'
  | 'stickers'
  | 'elements'

export type Particle =
  | 'embers'
  | 'petals'
  | 'snow'
  | 'sand'
  | 'sparks'
  | 'smog'
  | 'rain'
  | 'motes'
  | 'mist'
  | 'stars'
  | 'void'
  | 'fireflies'
  | 'leaves'

export type ModesStyle = 'row' | 'arc' | 'stairs'
export type FriendsStyle = 'row' | 'list' | 'grid'

export interface RegionTheme<K extends string = string> {
  key: K
  name: string
  /** 地名副标题（例：不朽堡垒） */
  place: string
  latin: string
  /** 主色 / 辅色 / 面板底 / 文字 / 天空上下 */
  palette: { accent: string; accent2: string; panel: string; ink: string; sky: [string, string] }
  /** 面板材质，决定面板底纹和边 */
  material:
    | 'iron'
    | 'jade'
    | 'ice'
    | 'sandstone'
    | 'brass'
    | 'rust'
    | 'wood'
    | 'marble'
    | 'tomb'
    | 'astral'
    | 'chitin'
    | 'meadow'
    | 'temple'
  particle: Particle
  words: {
    start: string
    cancel: string
    log: string
    friends: string
    banner: string
  }
  story: { title: string; unit: string; subtitle: string }
  module: ModuleKind
  modes: ModesStyle
  friends: FriendsStyle
  layout: Partial<Record<HubSlot, Box | null>>
  decor: Decor[]
  /** 素材角色 → 素材编号（素材包编号不统一时覆盖，默认见 ASSET_ROLES） */
  roles?: Partial<Record<AssetRole, string>>
  /** 出身英雄 id（官方宇宙站阵营）；同一英雄只能出现在一个主题里 */
  champions: number[]
  /** 面板角饰：city = 专属角饰（assets/hub/corners/<key>.webp），laurel = 月桂，gold = 金纹 */
  corner: CornerKind
  /** 氛围件（雾带 / 拱门顶饰 / 火盆 / 光点），按传送门位置摆放 */
  atmos?: AtmosKind[]
}

export type AssetRole = 'crest' | 'gate' | 'corner' | 'flag' | 'banner' | 'seal'
export type CornerKind = 'city' | 'laurel' | 'gold'
export type AtmosKind = 'fog' | 'arch' | 'brazier' | 'motes'

/** 布局盒子简写 */
export const L = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })

/** 主题文件用：保留 key 的字面量类型（RegionKey 由注册表推出） */
export function defineTheme<K extends string>(theme: RegionTheme<K>): RegionTheme<K> {
  return theme
}

// ===== 专属模块 =====

export interface ModuleView {
  title: string
  /** 大字 */
  value: string
  /** 一句话 */
  sub: string
  /** 0..1，用作进度条 / 刻度 */
  progress: number
  /** 分段（例：5 段征服进度），可选 */
  segments?: { total: number; filled: number }
  /** 多项小指标（以绪塔尔元素、德玛西亚勋章），可选 */
  items?: { label: string; value: string; p?: number }[]
}
