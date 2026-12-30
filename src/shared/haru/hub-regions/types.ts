/**
 * 1.6.80：城邦主题的类型。每个主题一个文件（themes/<key>.ts），注册在 themes/index.ts。
 *
 */

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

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
  modes: ModesStyle
  friends: FriendsStyle
  /** 出身英雄 id（官方宇宙站阵营）；同一英雄只能出现在一个主题里 */
  champions: number[]
  /** 面板角饰：city = 专属角饰（assets/hub/corners/<key>.webp），laurel = 月桂，gold = 金纹 */
  corner: CornerKind
}

export type CornerKind = 'city' | 'laurel' | 'gold'

/** 主题文件用：保留 key 的字面量类型（RegionKey 由注册表推出） */
export function defineTheme<K extends string>(theme: RegionTheme<K>): RegionTheme<K> {
  return theme
}
