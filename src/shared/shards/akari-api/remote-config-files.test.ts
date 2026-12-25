import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  AkariAutoSelectGroupsConfigSchema,
  AkariLeagueServersConfigSchema,
  AkariSupportedQueuesConfigSchema,
  AkariTftTablesConfigSchema
} from './schemas'

/**
 * 1.6.60：仓库 config/ 下的远程配置必须能通过软件里的同一套校验，
 * 否则软件会静默丢弃远程配置、只用安装包自带的那份。改 config/ 时这个测试会兜底。
 */
const CONFIG_DIR = join(__dirname, '../../../../config')
const read = (file: string) => JSON.parse(readFileSync(join(CONFIG_DIR, file), 'utf8'))

describe('config/*.json 远程配置', () => {
  it.each([
    ['league-servers.json', AkariLeagueServersConfigSchema],
    ['supported-queues.json', AkariSupportedQueuesConfigSchema],
    ['auto-select-groups.json', AkariAutoSelectGroupsConfigSchema],
    ['tft-tables.json', AkariTftTablesConfigSchema]
  ] as const)('%s 通过校验，updatedAt 能被 Date.parse 解析', (file, schema) => {
    const data = read(file)
    const result = schema.safeParse(data)
    expect(result.success, JSON.stringify(result.error ?? null)).toBe(true)
    expect(Number.isNaN(Date.parse(data.updatedAt))).toBe(false)
  })

  it('tft-tables.json 的每一行商店概率合计 100', () => {
    const data = read('tft-tables.json')
    for (const row of Object.values<number[]>(data.shopOdds)) {
      expect(row.reduce((a, b) => a + b, 0)).toBe(100)
    }
  })
})
