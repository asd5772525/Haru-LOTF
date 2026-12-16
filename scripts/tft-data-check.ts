/**
 * 校验腾讯云顶数据还能被 src/shared/tft/tencent-data.ts 正确解析（CI 定时任务用）
 *
 * 用法：
 *   esbuild scripts/tft-data-check.ts --bundle --platform=node --outfile=out/tft-data-check.cjs
 *   node out/tft-data-check.cjs <目录>
 * 目录里放 chess.js race.js job.js equip.js hex.js lineup_total.json（curl 下载的原始文件）
 * 有致命问题时退出码为 1
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  type TftDataFileKey,
  parseLooseJson,
  validateTftData
} from '../src/shared/tft/tencent-data'

const dir = process.argv[2] || '.'
const files: Record<TftDataFileKey, string> = {
  chess: 'chess.js',
  race: 'race.js',
  job: 'job.js',
  equip: 'equip.js',
  hex: 'hex.js',
  lineups: 'lineup_total.json'
}

const raw: Partial<Record<TftDataFileKey, any>> = {}
const loadErrors: string[] = []
for (const [key, name] of Object.entries(files) as [TftDataFileKey, string][]) {
  const p = join(dir, name)
  if (!existsSync(p)) {
    loadErrors.push(`缺少文件 ${name}`)
    continue
  }
  try {
    raw[key] = parseLooseJson(readFileSync(p, 'utf-8'))
  } catch (e: any) {
    loadErrors.push(`${name} 不是合法 JSON：${e?.message ?? e}`)
  }
}

const report = validateTftData(raw)
report.errors.unshift(...loadErrors)

console.log(`数据版本：${report.meta.version} ${report.meta.season} ${report.meta.time}`)
console.log('数量：', JSON.stringify(report.counts))
for (const w of report.warnings) console.log(`::warning::${w}`)
for (const e of report.errors) console.log(`::error::${e}`)

if (report.errors.length) {
  console.log(`解析校验失败（${report.errors.length} 项）`)
  process.exit(1)
}
console.log('解析校验通过')
