/**
 * 1.6.83：城邦构图注册表（每个城邦一个文件，坐标 = 1280×760 舞台像素）。
 * 渲染：views/hub/objects/RegionComposition.vue。
 */
import type { RegionKey } from '..'
import bandle from './bandle'
import bilgewater from './bilgewater'
import demacia from './demacia'
import freljord from './freljord'
import ionia from './ionia'
import ixtal from './ixtal'
import noxus from './noxus'
import piltover from './piltover'
import runeterra from './runeterra'
import shadowisles from './shadowisles'
import shurima from './shurima'
import targon from './targon'
import type { RegionComp } from './types'
import voidComp from './void'
import zaun from './zaun'

export * from './types'

export const REGION_COMPS: Record<RegionKey, RegionComp> = {
  runeterra,
  ionia,
  noxus,
  demacia,
  freljord,
  piltover,
  zaun,
  targon,
  shurima,
  bilgewater,
  shadowisles,
  void: voidComp,
  bandle,
  ixtal
}

export function regionComp(key: string): RegionComp {
  return REGION_COMPS[key as RegionKey] ?? REGION_COMPS.runeterra
}
