/**
 * 城邦主题注册表。顺序 = 「按日期轮换」的顺序（REGION_KEYS），新加主题时追加在末尾。
 * 加一个主题：themes/<key>.ts 一个文件 + 这里一行（素材放 assets/hub/regions/<key>/）。
 */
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
import voidTheme from './void'
import zaun from './zaun'

export const THEME_LIST = [
  noxus,
  ionia,
  freljord,
  shurima,
  piltover,
  zaun,
  bilgewater,
  demacia,
  shadowisles,
  targon,
  voidTheme,
  bandle,
  ixtal,
  runeterra
] as const
