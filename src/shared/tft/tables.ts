/**
 * 云顶静态数值表：内置一份（安装包自带），运行时可被仓库 config/tft-tables.json 覆盖。
 * 换赛季 / 补丁改了商店概率或升级经验时，只改 config/tft-tables.json（记得改 updatedAt），不用发版。
 */
import type { AkariTftTablesConfig } from '@shared/shards/akari-api/types'

import { XP_TO_NEXT } from './economy'
import { DEFAULT_SHOP_ODDS } from './odds'

export const BUILTIN_TFT_TABLES: AkariTftTablesConfig = {
  updatedAt: '2026-12-15T00:00:00-08:00',
  patch: 'Set 19 (19.2)',
  shopOdds: Object.fromEntries(
    Object.entries(DEFAULT_SHOP_ODDS).map(([lv, row]) => [lv, [...row]])
  ) as AkariTftTablesConfig['shopOdds'],
  xpToNext: Object.fromEntries(Object.entries(XP_TO_NEXT).map(([lv, xp]) => [lv, xp]))
}
