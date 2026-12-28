/**
 * 1.6.69：指挥台「城邦」主题。
 *
 * 指挥台按当前英雄的出身城邦切换整套场景：布局、配色、物件、叫法、专属模块和底部「战记」都不同。
 * 这里只放纯数据与纯函数（可测），渲染在 views/hub/Hub.vue。
 *
 * 坐标系：设计稿舞台 1280×760（像素），渲染时整体等比缩放到窗口里，所以不会溢出。
 */
import type { HubRecentGame, HubRecord } from './hub'

export const REGION_KEYS = [
  'noxus',
  'ionia',
  'freljord',
  'shurima',
  'piltover',
  'zaun',
  'bilgewater',
  'demacia',
  'shadowisles',
  'targon',
  'void',
  'bandle',
  'ixtal',
  // 1.6.79：无归属英雄（宇宙站阵营为「符文之地」）
  'runeterra'
] as const
export type RegionKey = (typeof REGION_KEYS)[number]

/** 英雄出身城邦（来自官方宇宙站阵营；1.6.79：无阵营的英雄归「符文之地 · 无归属」） */
const REGION_CHAMPIONS: Record<RegionKey, number[]> = {
  freljord: [2, 20, 22, 23, 34, 48, 77, 79, 106, 113, 127, 150, 201, 516, 893],
  demacia: [3, 5, 10, 25, 37, 59, 67, 78, 86, 99, 102, 114, 133, 517, 805],
  bilgewater: [4, 21, 41, 104, 111, 420, 555, 895],
  zaun: [6, 19, 27, 29, 36, 40, 53, 112, 115, 154, 221, 222, 245, 888],
  noxus: [7, 8, 14, 50, 55, 69, 82, 91, 92, 119, 122, 233, 240, 360, 526, 799, 800],
  ionia: [
    11, 39, 43, 62, 64, 84, 85, 98, 103, 110, 134, 141, 157, 202, 238, 427, 497, 498, 777, 804, 875,
    876, 910
  ],
  shurima: [15, 32, 33, 58, 75, 101, 163, 166, 268, 897, 950],
  targon: [16, 44, 80, 89, 131, 142, 523],
  bandle: [17, 18, 42, 45, 68, 117, 350],
  shadowisles: [30, 57, 60, 83, 120, 234, 412, 429, 711, 887],
  void: [31, 38, 90, 96, 121, 145, 161, 200, 421],
  piltover: [51, 61, 74, 81, 126, 147, 164, 254],
  ixtal: [54, 72, 76, 107, 143, 246, 518, 902],
  runeterra: [
    1, 9, 12, 13, 24, 26, 28, 35, 56, 63, 105, 136, 203, 223, 235, 236, 266, 267, 432, 901, 904
  ]
}

const CHAMPION_REGION = new Map<number, RegionKey>()
for (const k of REGION_KEYS) for (const id of REGION_CHAMPIONS[k]) CHAMPION_REGION.set(id, k)

export function championRegion(id: number | null | undefined): RegionKey | null {
  return (id && CHAMPION_REGION.get(id)) || null
}

/** 没有英雄可依据时：按日期轮换（同一天固定一个城邦） */
export function dailyRegion(ts: number): RegionKey {
  const d = new Date(ts)
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  return REGION_KEYS[((day % REGION_KEYS.length) + REGION_KEYS.length) % REGION_KEYS.length]
}

/** 选城邦：手动指定 > 当前英雄出身 > 上次的城邦 > 按日期轮换 */
export function pickRegion(opts: {
  manual?: string | null
  championId?: number | null
  last?: string | null
  now: number
}): RegionKey {
  const isKey = (v: unknown): v is RegionKey => REGION_KEYS.includes(v as RegionKey)
  if (isKey(opts.manual)) return opts.manual
  const byChamp = championRegion(opts.championId)
  if (byChamp) return byChamp
  if (isKey(opts.last)) return opts.last
  return dailyRegion(opts.now)
}

// ===== 布局 =====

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

export interface RegionTheme {
  key: RegionKey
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
}

export type AssetRole = 'crest' | 'gate' | 'corner' | 'flag' | 'banner' | 'seal'
const ASSET_ROLES: Record<AssetRole, string> = {
  crest: '01',
  gate: '04',
  corner: '09',
  flag: '10',
  banner: '11',
  seal: '12'
}
export function roleAsset(theme: RegionTheme, role: AssetRole) {
  return theme.roles?.[role] ?? ASSET_ROLES[role]
}

// ===== 1.6.79 城邦角饰 + 指挥台氛围件 =====

/** 有专属角饰的城邦；其余用通用角饰（月桂给自然系，金纹给其余） */
const CITY_CORNERS: RegionKey[] = [
  'noxus',
  'ionia',
  'freljord',
  'shurima',
  'piltover',
  'zaun',
  'bilgewater',
  'demacia'
]
const LAUREL_CORNERS: RegionKey[] = ['bandle', 'ixtal']

/** 面板角饰素材名（assets/hub/corners/<名>.webp） */
export function cornerAsset(key: RegionKey): string {
  if (CITY_CORNERS.includes(key)) return key
  return LAUREL_CORNERS.includes(key) ? 'laurel' : 'gold'
}

export type AtmosKind = 'fog' | 'arch' | 'brazier' | 'motes'

/** 氛围件：雾带给暗影岛/祖安/无归属，光点给艾欧尼亚/班德尔，火盆和拱门顶饰按城邦挑 */
const ATMOS: Partial<Record<RegionKey, AtmosKind[]>> = {
  shadowisles: ['fog', 'brazier'],
  zaun: ['fog'],
  runeterra: ['fog', 'arch', 'brazier', 'motes'],
  ionia: ['motes'],
  bandle: ['motes'],
  noxus: ['arch']
}

/**
 * 氛围件摆放（舞台像素）：围着中央传送门（layout.gate）摆，
 * 布局不同的城邦也不会压到面板；没有传送门时只放雾带。
 */
export function atmosDecor(theme: RegionTheme): (Decor & { a: AtmosKind })[] {
  const kinds = ATMOS[theme.key] ?? []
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

const L = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })

export const REGION_THEMES: Record<RegionKey, RegionTheme> = {
  noxus: {
    key: 'noxus',
    name: '诺克萨斯',
    place: '不朽堡垒',
    latin: 'NOXUS',
    palette: {
      accent: '#e0303f',
      accent2: '#c9a27a',
      panel: 'rgba(22,16,18,.82)',
      ink: '#efe4d6',
      sky: ['#3a0d0f', '#0d0809']
    },
    material: 'iron',
    particle: 'embers',
    words: { start: '出征', cancel: '撤军', log: '前线军报', friends: '军团名册', banner: '统帅' },
    story: { title: '战记', unit: '章', subtitle: '铁血之路' },
    module: 'conquest',
    modes: 'arc',
    friends: 'row',
    layout: {
      banner: L(30, 80, 150, 320),
      record: L(190, 110, 180, 300),
      skins: L(30, 410, 340, 190),
      modes: L(20, 612, 430, 84),
      gate: L(440, 86, 400, 464),
      module: L(470, 628, 340, 56),
      top5: L(920, 72, 340, 112),
      log: L(920, 192, 340, 228),
      friends: L(920, 430, 340, 176),
      strip: L(460, 700, 800, 50)
    },
    decor: [
      { a: 'main', x: 250, y: 330, w: 780, z: 0, o: 0.55 },
      { a: '07', x: 360, y: 300, w: 120, z: 0, o: 0.7 },
      { a: '07', x: 800, y: 300, w: 120, z: 0, o: 0.7, flip: true },
      { a: '10', x: -30, y: 500, w: 110, z: 1 },
      { a: '10', x: 1200, y: 500, w: 110, z: 1, flip: true }
    ]
  },
  ionia: {
    key: 'ionia',
    name: '艾欧尼亚',
    place: '普雷西典',
    latin: 'IONIA',
    palette: {
      accent: '#3fd4b4',
      accent2: '#f3b6c8',
      panel: 'rgba(16,40,44,.72)',
      ink: '#f4efe6',
      sky: ['#2b2a52', '#0d1c26']
    },
    material: 'jade',
    particle: 'petals',
    words: { start: '启程', cancel: '止步', log: '灵笺', friends: '同行者', banner: '灵旗' },
    story: { title: '灵花志', unit: '夜', subtitle: '心如止水' },
    module: 'calm',
    modes: 'arc',
    friends: 'row',
    layout: {
      skins: L(30, 116, 340, 214),
      banner: L(382, 88, 120, 300),
      record: L(30, 344, 250, 186),
      module: L(292, 400, 170, 130),
      modes: L(20, 600, 470, 90),
      gate: L(510, 100, 370, 440),
      top5: L(900, 72, 360, 132),
      log: L(940, 224, 320, 226),
      friends: L(880, 470, 380, 160),
      strip: L(0, 704, 1280, 48)
    },
    decor: [
      { a: 'main', x: 860, y: 40, w: 420, z: 0, o: 0.9 },
      { a: '03', x: -40, y: 60, w: 520, z: 0, o: 0.85 },
      { a: '05', x: 820, y: 560, w: 110, z: 1 },
      { a: '07', x: 860, y: 380, w: 90, z: 1 }
    ]
  },
  freljord: {
    key: 'freljord',
    name: '弗雷尔卓德',
    place: '嚎哭深渊',
    latin: 'FRELJORD',
    palette: {
      accent: '#5ee0ff',
      accent2: '#e7d3a8',
      panel: 'rgba(14,30,44,.74)',
      ink: '#eef6fb',
      sky: ['#0b2a44', '#06121c']
    },
    material: 'ice',
    particle: 'snow',
    words: {
      start: '吹响号角',
      cancel: '收兵',
      log: '冰原口信',
      friends: '部落同袍',
      banner: '部落'
    },
    story: { title: '冰原史诗', unit: '节', subtitle: '寒风中的弓' },
    module: 'campfire',
    modes: 'arc',
    friends: 'row',
    layout: {
      banner: L(20, 80, 140, 330),
      skins: L(176, 88, 340, 206),
      record: L(170, 318, 250, 190),
      module: L(430, 380, 120, 150),
      modes: L(20, 592, 450, 96),
      gate: L(560, 76, 420, 420),
      top5: L(990, 72, 280, 124),
      log: L(1006, 210, 264, 236),
      friends: L(940, 504, 330, 150),
      strip: L(0, 704, 1280, 48)
    },
    decor: [
      { a: 'main', x: 0, y: 120, w: 560, z: 0, o: 0.75 },
      { a: '08', x: 1040, y: 60, w: 150, z: 0, o: 0.8 },
      { a: '05', x: 470, y: 280, w: 120, z: 1 },
      { a: '05', x: 940, y: 420, w: 100, z: 1 },
      { a: '07', x: -20, y: 470, w: 90, z: 1 }
    ]
  },
  shurima: {
    key: 'shurima',
    name: '恕瑞玛',
    place: '太阳圆盘',
    latin: 'SHURIMA',
    palette: {
      accent: '#f3c34a',
      accent2: '#3fa3d9',
      panel: 'rgba(48,30,12,.74)',
      ink: '#fbf1dc',
      sky: ['#d98a2b', '#3a1d0b']
    },
    material: 'sandstone',
    particle: 'sand',
    words: { start: '崛起', cancel: '隐退', log: '神谕', friends: '同盟', banner: '飞升者' },
    story: { title: '太阳纪年', unit: '章', subtitle: '飞升之路' },
    module: 'hourglass',
    modes: 'row',
    friends: 'row',
    layout: {
      banner: L(30, 80, 200, 110),
      record: L(30, 204, 200, 300),
      skins: L(244, 150, 260, 330),
      module: L(244, 492, 260, 96),
      modes: L(20, 604, 490, 88),
      gate: L(510, 66, 300, 430),
      top5: L(840, 72, 420, 140),
      log: L(900, 226, 360, 204),
      friends: L(860, 448, 400, 170),
      strip: L(260, 704, 1000, 48)
    },
    decor: [
      { a: 'main', x: 320, y: 300, w: 680, z: 0, o: 0.6 },
      { a: '05', x: 560, y: 20, w: 200, z: 0, o: 0.9 },
      { a: '07', x: 820, y: 230, w: 90, z: 1 },
      { a: '07', x: 1210, y: 230, w: 90, z: 1, flip: true }
    ]
  },
  piltover: {
    key: 'piltover',
    name: '皮尔特沃夫',
    place: '进步之城',
    latin: 'PILTOVER',
    palette: {
      accent: '#4fc3ff',
      accent2: '#d9a441',
      panel: 'rgba(18,28,40,.78)',
      ink: '#f3efe6',
      sky: ['#24365a', '#0b111c']
    },
    material: 'brass',
    particle: 'sparks',
    words: { start: '启动', cancel: '暂停', log: '电报', friends: '联络人', banner: '执法官' },
    story: { title: '进步日志', unit: '号', subtitle: '海克斯之光' },
    module: 'efficiency',
    modes: 'row',
    friends: 'grid',
    layout: {
      banner: L(30, 80, 210, 100),
      record: L(30, 190, 320, 226),
      skins: L(362, 150, 220, 310),
      module: L(30, 428, 320, 100),
      modes: L(20, 604, 570, 88),
      gate: L(604, 86, 380, 440),
      top5: L(1000, 72, 270, 150),
      log: L(992, 236, 278, 214),
      friends: L(992, 460, 278, 230),
      strip: L(0, 708, 1280, 44)
    },
    decor: [
      { a: 'main', x: 560, y: 290, w: 720, z: 0, o: 0.55 },
      { a: '07', x: 900, y: 40, w: 130, z: 0, o: 0.8 },
      { a: '03', x: 260, y: 66, w: 220, z: 0, o: 0.7 },
      { a: '08', x: 570, y: 420, w: 70, z: 1 },
      { a: '08', x: 950, y: 420, w: 70, z: 1, flip: true }
    ]
  },
  zaun: {
    key: 'zaun',
    name: '祖安',
    place: '炼金底城',
    latin: 'ZAUN',
    palette: {
      accent: '#7dff4a',
      accent2: '#ff4fb4',
      panel: 'rgba(16,24,16,.8)',
      ink: '#e9f3e2',
      sky: ['#18301a', '#070b07']
    },
    material: 'rust',
    particle: 'smog',
    words: { start: '点火', cancel: '泄压', log: '地下电台', friends: '帮派', banner: '通缉' },
    story: { title: '底城纪事', unit: '号', subtitle: '绿烟之下' },
    module: 'pressure',
    modes: 'row',
    friends: 'list',
    layout: {
      banner: L(20, 80, 200, 190),
      record: L(20, 280, 220, 250),
      gate: L(250, 86, 400, 446),
      skins: L(680, 116, 260, 370),
      module: L(680, 500, 260, 92),
      modes: L(20, 612, 630, 84),
      top5: L(960, 72, 310, 120),
      log: L(960, 200, 310, 230),
      friends: L(960, 440, 310, 240),
      strip: L(660, 704, 610, 48)
    },
    decor: [
      { a: 'main', x: 120, y: 260, w: 900, z: 0, o: 0.5 },
      { a: '07', x: 640, y: 40, w: 110, z: 0, o: 0.8 },
      { a: '08', x: 620, y: 470, w: 70, z: 1 },
      { a: '05', x: 220, y: 520, w: 90, z: 1 }
    ]
  },
  bilgewater: {
    key: 'bilgewater',
    name: '比尔吉沃特',
    place: '屠宰码头',
    latin: 'BILGEWATER',
    palette: {
      accent: '#ffb347',
      accent2: '#3fc1b0',
      panel: 'rgba(30,22,14,.8)',
      ink: '#f6ecd9',
      sky: ['#1b2b3a', '#081016']
    },
    material: 'wood',
    particle: 'rain',
    words: { start: '起锚', cancel: '落帆', log: '航海日志', friends: '船员', banner: '悬赏' },
    story: { title: '港口传闻', unit: '幕', subtitle: '血港风暴' },
    module: 'bounty',
    modes: 'row',
    friends: 'row',
    layout: {
      skins: L(30, 86, 340, 196),
      banner: L(30, 292, 160, 250),
      record: L(200, 300, 200, 242),
      module: L(30, 552, 370, 58),
      modes: L(20, 620, 450, 76),
      gate: L(430, 86, 420, 446),
      top5: L(880, 72, 390, 140),
      log: L(900, 222, 370, 218),
      friends: L(880, 450, 390, 160),
      strip: L(0, 704, 1280, 48)
    },
    decor: [
      { a: 'main', x: 300, y: 330, w: 760, z: 0, o: 0.6 },
      { a: '03', x: 880, y: 40, w: 300, z: 0, o: 0.6 },
      { a: '07', x: 1180, y: 300, w: 110, z: 1 },
      { a: '05', x: 330, y: 480, w: 90, z: 1 }
    ]
  },
  demacia: {
    key: 'demacia',
    name: '德玛西亚',
    place: '雄都',
    latin: 'DEMACIA',
    palette: {
      accent: '#f0c75e',
      accent2: '#d6e4ff',
      panel: 'rgba(20,32,58,.74)',
      ink: '#fbf6ea',
      sky: ['#6e9bd6', '#1a2a46']
    },
    material: 'marble',
    particle: 'motes',
    words: {
      start: '为了德玛西亚',
      cancel: '收剑',
      log: '王庭公告',
      friends: '骑士团',
      banner: '旗手'
    },
    story: { title: '王国编年史', unit: '卷', subtitle: '永不退缩' },
    module: 'honor',
    modes: 'row',
    friends: 'row',
    layout: {
      strip: L(340, 66, 600, 38),
      banner: L(30, 80, 160, 300),
      record: L(30, 392, 330, 170),
      module: L(20, 576, 270, 116),
      gate: L(470, 110, 340, 440),
      modes: L(300, 622, 610, 80),
      skins: L(940, 80, 320, 330),
      log: L(920, 420, 340, 150),
      top5: L(200, 110, 240, 260),
      friends: L(920, 580, 340, 116)
    },
    roles: { banner: '07', flag: '07', corner: '13', seal: '01' },
    decor: [
      { a: 'main', x: 280, y: 60, w: 720, z: 0, o: 0.55 },
      { a: '12', x: 520, y: 470, w: 240, z: 0, o: 0.8 },
      { a: '07', x: 420, y: 160, w: 80, z: 1 },
      { a: '07', x: 780, y: 160, w: 80, z: 1, flip: true }
    ]
  },
  shadowisles: {
    key: 'shadowisles',
    name: '暗影岛',
    place: '破败王城',
    latin: 'SHADOW ISLES',
    palette: {
      accent: '#5fffd0',
      accent2: '#bfc7c4',
      panel: 'rgba(10,22,22,.82)',
      ink: '#e4efea',
      sky: ['#0f2a2a', '#040808']
    },
    material: 'tomb',
    particle: 'mist',
    words: { start: '起灵', cancel: '安息', log: '亡者低语', friends: '亲属', banner: '亡魂' },
    story: { title: '厄运之夜', unit: '夜', subtitle: '黑雾降临' },
    module: 'souls',
    modes: 'arc',
    friends: 'row',
    layout: {
      record: L(30, 80, 160, 300),
      banner: L(200, 80, 130, 300),
      skins: L(30, 396, 300, 204),
      module: L(340, 420, 120, 180),
      modes: L(20, 620, 520, 76),
      gate: L(460, 66, 360, 474),
      top5: L(880, 72, 390, 120),
      log: L(900, 206, 370, 232),
      friends: L(880, 450, 390, 170),
      strip: L(560, 704, 710, 48)
    },
    decor: [
      { a: 'main', x: 300, y: 250, w: 700, z: 0, o: 0.55 },
      { a: '03', x: -40, y: 380, w: 260, z: 0, o: 0.6 },
      { a: '08', x: 420, y: 430, w: 70, z: 1 },
      { a: '08', x: 800, y: 430, w: 70, z: 1, flip: true }
    ]
  },
  targon: {
    key: 'targon',
    name: '巨神峰',
    place: '星界神殿',
    latin: 'TARGON',
    palette: {
      accent: '#c9b6ff',
      accent2: '#ffd27a',
      panel: 'rgba(22,20,52,.76)',
      ink: '#f1eeff',
      sky: ['#1a1446', '#05040f']
    },
    material: 'astral',
    particle: 'stars',
    words: { start: '登顶', cancel: '下山', log: '星谕', friends: '同登者', banner: '星灵' },
    story: { title: '星界纪', unit: '级', subtitle: '登峰之试' },
    module: 'stars',
    modes: 'stairs',
    friends: 'row',
    layout: {
      skins: L(30, 80, 300, 244),
      banner: L(344, 88, 150, 230),
      record: L(30, 340, 260, 190),
      module: L(300, 420, 250, 120),
      modes: L(300, 560, 560, 110),
      gate: L(570, 66, 360, 396),
      top5: L(940, 72, 330, 130),
      log: L(960, 218, 300, 240),
      friends: L(900, 480, 370, 140),
      strip: L(0, 704, 1280, 48)
    },
    decor: [
      { a: 'main', x: 500, y: 200, w: 640, z: 0, o: 0.6 },
      { a: '05', x: 260, y: 300, w: 160, z: 0, o: 0.8 },
      { a: '03', x: 980, y: 520, w: 180, z: 0, o: 0.6 }
    ]
  },
  void: {
    key: 'void',
    name: '虚空',
    place: '裂隙',
    latin: 'THE VOID',
    palette: {
      accent: '#c45cff',
      accent2: '#4ff0ff',
      panel: 'rgba(26,10,40,.8)',
      ink: '#f1e6ff',
      sky: ['#2a0b44', '#05020a']
    },
    material: 'chitin',
    particle: 'void',
    words: {
      start: '吞噬',
      cancel: '闭合',
      log: '虚空低语',
      friends: '共生体',
      banner: '虚空之子'
    },
    story: { title: '裂隙观测', unit: '号', subtitle: '深渊凝视' },
    module: 'evolve',
    modes: 'arc',
    friends: 'list',
    layout: {
      strip: L(420, 66, 440, 32),
      banner: L(30, 80, 250, 92),
      record: L(30, 182, 260, 190),
      skins: L(30, 382, 280, 250),
      module: L(30, 642, 290, 56),
      gate: L(390, 96, 500, 500),
      modes: L(330, 664, 590, 76),
      top5: L(900, 72, 370, 112),
      log: L(930, 192, 340, 230),
      friends: L(930, 432, 340, 228)
    },
    decor: [
      { a: 'main', x: 160, y: 200, w: 960, z: 0, o: 0.45 },
      { a: '07', x: 860, y: 320, w: 120, z: 0, o: 0.7 },
      { a: '08', x: 300, y: 300, w: 90, z: 0, o: 0.7 }
    ]
  },
  bandle: {
    key: 'bandle',
    name: '班德尔城',
    place: '巨树村落',
    latin: 'BANDLE CITY',
    palette: {
      accent: '#ffcf4a',
      accent2: '#ff7a59',
      panel: 'rgba(40,32,14,.72)',
      ink: '#fff8e6',
      sky: ['#7cc2e8', '#2a4a26']
    },
    material: 'meadow',
    particle: 'fireflies',
    words: {
      start: '出发冒险',
      cancel: '回家',
      log: '小道消息',
      friends: '小伙伴',
      banner: '约德尔人'
    },
    story: { title: '约德尔游记', unit: '页', subtitle: '奥妙之旅' },
    module: 'stickers',
    modes: 'row',
    friends: 'row',
    layout: {
      skins: L(30, 88, 280, 244),
      banner: L(322, 80, 160, 130),
      record: L(322, 220, 140, 172),
      module: L(560, 90, 240, 140),
      top5: L(820, 72, 450, 112),
      gate: L(470, 300, 340, 320),
      log: L(950, 200, 320, 224),
      friends: L(860, 440, 410, 152),
      modes: L(20, 620, 450, 84),
      strip: L(0, 708, 1280, 44)
    },
    decor: [
      { a: 'main', x: 180, y: 40, w: 900, z: 0, o: 0.7 },
      { a: '07', x: 1120, y: 40, w: 140, z: 0, o: 0.8 },
      { a: '05', x: 420, y: 560, w: 100, z: 1 },
      { a: '05', x: 790, y: 580, w: 80, z: 1 }
    ]
  },
  ixtal: {
    key: 'ixtal',
    name: '以绪塔尔',
    place: '伊沙卡安',
    latin: 'IXTAL',
    palette: {
      accent: '#41e0a0',
      accent2: '#ffb347',
      panel: 'rgba(12,34,24,.76)',
      ink: '#effbf3',
      sky: ['#2f6a4a', '#0a1a12']
    },
    material: 'temple',
    particle: 'leaves',
    words: { start: '唤醒元素', cancel: '隐匿', log: '秘录', friends: '守护者', banner: '元素使' },
    story: { title: '丛林秘史', unit: '章', subtitle: '元素觉醒' },
    module: 'elements',
    modes: 'row',
    friends: 'row',
    layout: {
      record: L(30, 86, 260, 274),
      banner: L(300, 86, 150, 274),
      top5: L(20, 378, 440, 120),
      modes: L(20, 516, 440, 100),
      gate: L(480, 66, 320, 384),
      module: L(470, 540, 340, 84),
      skins: L(920, 80, 340, 284),
      log: L(940, 378, 320, 212),
      friends: L(880, 600, 390, 96),
      strip: L(0, 704, 1280, 48)
    },
    decor: [
      { a: 'main', x: 360, y: 200, w: 560, z: 0, o: 0.7 },
      { a: '07', x: 820, y: 360, w: 110, z: 0, o: 0.8 },
      { a: '03', x: 420, y: 470, w: 160, z: 0, o: 0.7 }
    ]
  },
  runeterra: {
    key: 'runeterra',
    name: '符文之地',
    place: '流浪者神龛',
    latin: 'RUNETERRA',
    palette: {
      accent: '#e6c27a',
      accent2: '#5fe3d0',
      panel: 'rgba(16,18,44,.8)',
      ink: '#eef0ff',
      sky: ['#18184a', '#04040e']
    },
    material: 'astral',
    particle: 'motes',
    words: { start: '启程', cancel: '驻足', log: '旅人札记', friends: '同行者', banner: '流浪者' },
    story: { title: '无归之路', unit: '程', subtitle: '四海为家' },
    module: 'stars',
    modes: 'arc',
    friends: 'list',
    layout: {
      record: L(30, 80, 160, 300),
      banner: L(200, 80, 130, 300),
      skins: L(30, 396, 300, 204),
      module: L(340, 420, 120, 180),
      modes: L(20, 620, 520, 76),
      gate: L(460, 66, 360, 474),
      top5: L(880, 72, 390, 120),
      log: L(900, 206, 370, 232),
      friends: L(880, 450, 390, 170),
      strip: L(560, 704, 710, 48)
    },
    decor: [
      { a: 'main', x: 280, y: 230, w: 720, z: 0, o: 0.55 },
      { a: '13', x: -30, y: 400, w: 240, z: 0, o: 0.6 },
      { a: '08', x: 420, y: 430, w: 74, z: 1 },
      { a: '08', x: 800, y: 430, w: 74, z: 1, flip: true },
      { a: '05', x: 1150, y: 560, w: 130, z: 0, o: 0.7 }
    ]
  }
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

const sameDay = (a: number, b: number) => {
  const x = new Date(a)
  const y = new Date(b)
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  )
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)
const mins = (sec: number) => Math.round(sec / 60)

export function regionModule(kind: ModuleKind, record: HubRecord, now: number): ModuleView {
  const games = record.games
  const today = games.filter((g) => sameDay(g.at, now))
  const tw = today.filter((g) => g.win).length
  const tl = today.length - tw
  const wins = record.wins
  const streak = record.streak
  const kda = (g: HubRecentGame[]) => {
    const d = g.reduce((s, x) => s + x.deaths, 0)
    return g.reduce((s, x) => s + x.kills + x.assists, 0) / Math.max(1, d)
  }
  switch (kind) {
    case 'conquest': {
      const filled = Math.max(0, Math.min(5, streak))
      return {
        title: '战功 · 征服',
        value: `${tw} 胜 ${tl} 负`,
        sub: filled >= 5 ? '五连征服达成' : `再赢 ${5 - filled} 把达成五连征服`,
        progress: filled / 5,
        segments: { total: 5, filled }
      }
    }
    case 'calm': {
      const p = clamp01(0.5 + streak * 0.1)
      const word = streak >= 3 ? '平和' : streak <= -2 ? '波动' : '安定'
      const tip =
        streak <= -2
          ? `${-streak} 连败，歇一会儿再来`
          : streak >= 3
            ? `${streak} 连胜，适合打一把排位`
            : '心境安定'
      return { title: '心境 · 平衡', value: word, sub: tip, progress: p }
    }
    case 'campfire': {
      const sec = today.reduce((s, g) => s + g.duration, 0)
      const h = Math.floor(sec / 3600)
      const m = Math.round((sec % 3600) / 60)
      const long = sec >= 3 * 3600
      return {
        title: '篝火 · 休息',
        value: h ? `${h} 小时 ${m} 分` : `${m} 分钟`,
        sub: long ? '今天征战够久了，烤烤火再出发' : '今天的征途刚开始',
        progress: clamp01(sec / (4 * 3600))
      }
    }
    case 'hourglass': {
      const avg = today.length ? today.reduce((s, g) => s + g.duration, 0) / today.length : 0
      return {
        title: '风沙沙漏 · 征途',
        value: `今日 ${today.length} 场`,
        sub: today.length ? `平均 ${mins(avg)} 分钟` : '今天还没出征',
        progress: clamp01(today.length / 10)
      }
    }
    case 'efficiency': {
      const a = games.slice(0, 10)
      const b = games.slice(10, 20)
      const wr = (g: HubRecentGame[]) => (g.length ? g.filter((x) => x.win).length / g.length : 0)
      const delta = b.length ? Math.round((wr(a) - wr(b)) * 100) : 0
      return {
        title: '海克斯能量 · 效率',
        value: `${delta >= 0 ? '+' : ''}${delta}%`,
        sub: b.length ? '近 10 场胜率对比之前 10 场' : '再多打几场就能对比',
        progress: clamp01(0.5 + delta / 100)
      }
    }
    case 'pressure': {
      const lose = streak < 0 ? -streak : 0
      return {
        title: '化合压力 · 上头',
        value: lose ? `连败 ${lose}` : '状态稳定',
        sub: lose >= 3 ? '压力过高，先泄压休息' : lose ? '注意别上头' : '压力正常',
        progress: clamp01(lose / 4)
      }
    }
    case 'bounty': {
      const week = games.filter((g) => now - g.at < 7 * 86400000)
      const coins = week.reduce((s, g) => s + (g.win ? 100 : 20) + g.kills * 10, 0)
      return {
        title: '赏金 · 金币',
        value: coins.toLocaleString('en-US'),
        sub: `本周 ${week.length} 场的赏金`,
        progress: clamp01(coins / 3000)
      }
    }
    case 'honor': {
      const penta = games.filter((g) => g.multiKill >= 5).length
      const quadra = games.filter((g) => g.multiKill === 4).length
      const legend = games.filter((g) => g.kills + g.assists >= 20 && g.deaths <= 3).length
      return {
        title: '荣誉 · 勋章',
        value: `${penta + quadra + legend} 枚`,
        sub: '近 20 场获得',
        progress: clamp01((penta + quadra + legend) / 6),
        items: [
          { label: '五杀', value: String(penta) },
          { label: '四杀', value: String(quadra) },
          { label: '统治', value: String(legend) }
        ]
      }
    }
    case 'souls': {
      const k = games.reduce((s, g) => s + g.kills, 0)
      const a = games.reduce((s, g) => s + g.assists, 0)
      return {
        title: '灵魂 · 收割',
        value: `${k}`,
        sub: `近 ${games.length} 场击杀 ${k} · 助攻 ${a}`,
        progress: clamp01(k / 150)
      }
    }
    case 'stars': {
      const lit = wins % 5
      return {
        title: '星辰 · 进阶',
        value: `${lit} / 5`,
        sub: `再赢 ${5 - lit} 场点亮星座`,
        progress: lit / 5,
        segments: { total: 5, filled: lit }
      }
    }
    case 'evolve': {
      const last4 = games.slice(0, 4).filter((g) => g.win).length
      return {
        title: '进化 · 吞噬',
        value: `${last4} / 4`,
        sub: last4 >= 4 ? '进化完成' : `再赢 ${4 - last4} 场完成进化`,
        progress: last4 / 4,
        segments: { total: 4, filled: last4 }
      }
    }
    case 'stickers': {
      let n = 0
      if (tw > 0) n++
      if (today.some((g) => g.multiKill >= 3)) n++
      if (today.some((g) => g.deaths === 0)) n++
      if (today.some((g) => g.kills + g.assists >= 20)) n++
      if (today.length >= 5) n++
      return {
        title: '冒险记 · 收集',
        value: `${n} 枚`,
        sub: n ? `今天解锁 ${n} 枚贴纸` : '今天还没有贴纸',
        progress: n / 5,
        segments: { total: 5, filled: n }
      }
    }
    case 'elements': {
      const g = games.slice(0, 10)
      const avgDmg = g.length ? g.reduce((s, x) => s + x.damage, 0) / g.length : 0
      const avgK = g.length ? g.reduce((s, x) => s + x.kills, 0) / g.length : 0
      const short = g.length ? g.filter((x) => x.duration < 18 * 60).length / g.length : 0
      const k = kda(g)
      const items = [
        { label: '稳', value: k.toFixed(1), p: clamp01(k / 6) },
        { label: '猛', value: `${Math.round(avgDmg / 1000)}k`, p: clamp01(avgDmg / 40000) },
        { label: '迅', value: `${Math.round(short * 100)}%`, p: short },
        { label: '韧', value: avgK.toFixed(1), p: clamp01(avgK / 12) }
      ]
      const best = [...items].sort((a, b) => (b.p ?? 0) - (a.p ?? 0))[0]
      return {
        title: '元素 · 共鸣',
        value: best.label,
        sub: g.length ? `最近的打法偏「${best.label}」` : '再打几场看看你的元素',
        progress: best.p ?? 0,
        items
      }
    }
  }
}

/** 底部「战记」一句话 */
export function storyLine(theme: RegionTheme, record: HubRecord) {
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
export function themeAssets(theme: RegionTheme) {
  const set = new Set<string>(
    (Object.keys(ASSET_ROLES) as AssetRole[]).map((r) => roleAsset(theme, r))
  )
  for (const d of theme.decor) set.add(d.a)
  return [...set]
}
