/**
 * 1.6.82：城邦分层素材按城邦懒加载。每个城邦一个小文件（只含图片地址），
 * 切到哪个城邦才 import 哪个；图片本身只有放进页面时才解码。
 * 素材缺了不报错：缺的那张用符文之地的同名图，再没有就空着。
 */
import type { RegionKey } from '@shared/haru/hub-regions'

export interface HubLayerSet {
  key: RegionKey
  bg: string
  landmark: string
  fg: string
  /** 1.6.97：ringLit = 整圈点亮的光环（程序用圆锥遮罩露出进度）；plinth = 核心下的托台（两行状态字） */
  core: { base: string; ring: string; ringLit: string; emblem: string; ready: string; plinth: string }
  /** 1.6.84：obj/<名>.webp → 地址（record、record-win/loss、top5、skin-frame、friend、link、bullet、seal） */
  obj: Record<string, string>
  /** 1.6.85：kit/<名>.webp → 地址（btn-ok/no-normal/hover：大厅助手按钮） */
  kit: Record<string, string>
}

type Files = Record<string, string>
const LOADERS: Record<RegionKey, () => Promise<{ default: Files }>> = {
  runeterra: () => import('./runeterra'),
  ionia: () => import('./ionia'),
  demacia: () => import('./demacia'),
  noxus: () => import('./noxus'),
  freljord: () => import('./freljord'),
  piltover: () => import('./piltover'),
  zaun: () => import('./zaun'),
  targon: () => import('./targon'),
  shurima: () => import('./shurima'),
  bilgewater: () => import('./bilgewater'),
  shadowisles: () => import('./shadowisles'),
  void: () => import('./void'),
  bandle: () => import('./bandle'),
  ixtal: () => import('./ixtal')
}

const cache = new Map<string, Promise<Files>>()
function files(key: RegionKey): Promise<Files> {
  let p = cache.get(key)
  if (!p) {
    const load = LOADERS[key]
    p = load
      ? load()
          .then((m) => m.default ?? {})
          .catch(() => ({}))
      : Promise.resolve({})
    cache.set(key, p)
  }
  return p
}

/** 文件表 → 素材组（路径形如 ../../../assets/hub/layer/<key>/kit/icon-log.webp） */
export function toLayerSet(key: RegionKey, own: Files, base: Files): HubLayerSet {
  const pick = (m: Files, rel: string, k: string) => m[`../../../assets/hub/layer/${k}/${rel}.webp`]
  const get = (rel: string, relBase = rel) =>
    pick(own, rel, key) ?? pick(base, relBase, 'runeterra') ?? ''
  const obj: Record<string, string> = {}
  const kit: Record<string, string> = {}
  for (const [m, k] of [
    [base, 'runeterra'],
    [own, key]
  ] as const) {
    const pre = `../../../assets/hub/layer/${k}/obj/`
    const preKit = `../../../assets/hub/layer/${k}/kit/`
    for (const [p, url] of Object.entries(m)) {
      if (p.startsWith(pre)) obj[p.slice(pre.length, -5)] = url
      // 按钮不从符文之地兜底：缺了就用程序画的
      else if (k === key && p.startsWith(preKit)) kit[p.slice(preKit.length, -5)] = url
    }
  }
  return {
    key,
    bg: get(`region-${key}-bg`, 'region-runeterra-bg'),
    landmark: get(`landmark-${key}`, 'landmark-runeterra'),
    fg: get(`fg-${key}`, 'fg-runeterra'),
    core: {
      base: get('core/core-base'),
      ring: get('core/core-ring'),
      ringLit: get('core/core-ring-lit'),
      emblem: get('core/core-emblem'),
      ready: get('core/core-ready') || get('core/core-emblem'),
      plinth: get('core/core-plinth')
    },
    obj,
    kit
  }
}

export async function loadHubLayers(key: RegionKey): Promise<HubLayerSet> {
  const [own, base] = await Promise.all([files(key), files('runeterra')])
  return toLayerSet(key, own, base)
}

/** 切换前先把大图解码好，切过去不闪 */
export function decodeImages(urls: string[], timeout = 1500): Promise<void> {
  const jobs = urls.filter(Boolean).map(
    (u) =>
      new Promise<void>((resolve) => {
        const img = new Image()
        img.decoding = 'async'
        img.src = u
        img.decode().then(
          () => resolve(),
          () => resolve()
        )
      })
  )
  return Promise.race([
    Promise.all(jobs).then(() => {}),
    new Promise<void>((r) => setTimeout(r, timeout))
  ])
}
