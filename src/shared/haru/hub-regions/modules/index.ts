import type { ModuleKind } from '../types'
import { bounty } from './bounty'
import { calm } from './calm'
import { campfire } from './campfire'
import { conquest } from './conquest'
import { efficiency } from './efficiency'
import { elements } from './elements'
import { evolve } from './evolve'
import { honor } from './honor'
import { hourglass } from './hourglass'
import { pressure } from './pressure'
import { souls } from './souls'
import { stars } from './stars'
import { stickers } from './stickers'
import type { ModuleFn } from './util'

/** 城邦专属模块：每种一个文件，主题里用 module: '<kind>' 选 */
export const MODULES: Record<ModuleKind, ModuleFn> = {
  conquest,
  calm,
  campfire,
  hourglass,
  efficiency,
  pressure,
  bounty,
  honor,
  souls,
  stars,
  evolve,
  stickers,
  elements
}
