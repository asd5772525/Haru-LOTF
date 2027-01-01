/**
 * 1.6.82：新首页横幅「臻彩轮播」。
 *
 * 皮肤池 = 稀有度 kMythic 的皮肤（约 176 款）：连着客户端时用 LCU 的
 * /lol-game-data/assets/v1/skins.json，否则用 CommunityDragon 同一份文件（中文名）。
 * 原画用 splashPath（居中版，头部不被裁掉），映射到 CommunityDragon 的 default 目录。
 * 主进程把筛好的列表存盘（CommunityDragon 每天最多拉一次），原画经 akari://haru-splash/<id>
 * 读取并在本地保留最近 6 张，断网时仍能轮播。原画不打进安装包。
 */

/** 1.6.98：皮肤池筛选规则版本，旧缓存按新规则作废 */
export const MYTHIC_POOL_VERSION = 3

export const MYTHIC_SPLASH_NAMESPACE = 'haru-mythic-splash'
export const MYTHIC_SPLASH_DOMAIN = 'haru-splash'

export const CDRAGON_SKINS_URL =
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/zh_cn/v1/skins.json'
const CDRAGON_ASSET_BASE =
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/'

/** 皮肤池最多多久刷新一次 */
export const MYTHIC_POOL_TTL = 24 * 3600_000
/** 本地保留最近几张原画 */
export const MYTHIC_SPLASH_KEEP = 6
/** 轮播间隔 / 渐变时长 */
export const MYTHIC_ROTATE_MS = 8000
export const MYTHIC_FADE_MS = 800

export interface MythicSkin {
  id: number
  name: string
  /** CommunityDragon 原画地址 */
  url: string
}

/** /lol-game-data/assets/v1/... → CommunityDragon default 目录（小写） */
export function cdragonAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null
  const rest = path.replace(/^\/?lol-game-data\/assets\//i, '').replace(/^\/+/, '')
  if (!rest) return null
  return CDRAGON_ASSET_BASE + rest.toLowerCase()
}

interface RawSkin {
  id?: number | string
  name?: string
  rarity?: string
  isBase?: boolean
  splashPath?: string
  /** 1.6.98：炫彩标记（LCU 个别数据会把炫彩放在顶层） */
  isChroma?: boolean
  parentSkinId?: number
  chromas?: { id?: number | string }[] | null
}

/** 1.6.98：原画路径里的 SkinNN 与皮肤自己的编号不一致 = 借用别的皮肤/炫彩的图（如「(2022)」再版） */
function splashSkinNum(path: string | undefined): number | null {
  const m = /\/skins?\/skin0*(\d+)\//i.exec(path ?? '')
  return m ? Number(m[1]) : null
}

/**
 * skins.json（对象或数组）→ kMythic 皮肤，按 id 排序去重。
 * 1.6.98：排除炫彩（在任一皮肤的 chromas 里、带 isChroma/parentSkinId）、
 * 原画借用别的皮肤编号的再版，以及同一张原画的重复项——只留皮肤本身的原画。
 */
export function filterMythicSkins(raw: unknown): MythicSkin[] {
  const list: RawSkin[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, RawSkin>)
      : []
  const chromaIds = new Set<number>()
  for (const s of list) for (const c of s?.chromas ?? []) chromaIds.add(Number(c?.id))
  const seen = new Set<number>()
  const seenUrl = new Set<string>()
  const out: MythicSkin[] = []
  for (const s of [...list].sort((a, b) => Number(a?.id) - Number(b?.id))) {
    if (!s || s.rarity !== 'kMythic' || s.isBase || s.isChroma) continue
    const id = Number(s.id)
    if (Number(s.parentSkinId) > 0 && Number(s.parentSkinId) !== id) continue
    if (chromaIds.has(id)) continue
    const num = splashSkinNum(s.splashPath)
    if (num !== null && num !== id % 1000) continue
    const url = cdragonAssetUrl(s.splashPath)
    if (!Number.isInteger(id) || id <= 0 || !url || seen.has(id) || seenUrl.has(url)) continue
    seen.add(id)
    seenUrl.add(url)
    out.push({ id, name: String(s.name ?? '').trim(), url })
  }
  return out.sort((a, b) => a.id - b.id)
}

export const mythicSplashSrc = (id: number) => `akari://${MYTHIC_SPLASH_DOMAIN}/${id}`

/** 缓存清理：按最近使用时间保留 keep 张，返回要删的文件名 */
export function splashEvictions(files: { name: string; at: number }[], keep = MYTHIC_SPLASH_KEEP) {
  return [...files]
    .sort((a, b) => b.at - a.at)
    .slice(keep)
    .map((f) => f.name)
}

/** 轮播顺序：按天固定的洗牌（同一天打开顺序一样，换天换一批） */
export function mythicOrder<T>(list: T[], seed: number): T[] {
  const a = [...list]
  let s = Math.floor(seed) >>> 0 || 1
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 1.6.85：随机顺序（每次打开都随机，轮播按这个顺序走） */
export function mythicShuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 皮肤名：去掉末尾重复的英雄名之外原样显示（「至臻 魔女 乐芙兰」） */
export const mythicLabel = (s: Pick<MythicSkin, 'name'> | null | undefined) => s?.name || '臻彩原画'

/**
 * 1.6.99：首页轮播改用国服「臻彩藏品」原画（女英雄，腾讯 CDN 横版图），
 * 不再用 skins.json 的 kMythic（那批主要是至臻）。id = 臻彩皮肤 id，去重。
 */
export function prestigeToPool(
  list: { skinId: number; name: string; url: string }[] | null | undefined
): MythicSkin[] {
  const seen = new Set<number>()
  const out: MythicSkin[] = []
  for (const a of list ?? []) {
    const id = Number(a?.skinId)
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue
    if (typeof a.url !== 'string' || !a.url.startsWith('https://game.gtimg.cn/')) continue
    seen.add(id)
    out.push({ id, name: String(a.name ?? '').trim(), url: a.url })
  }
  return out.sort((a, b) => a.id - b.id)
}
